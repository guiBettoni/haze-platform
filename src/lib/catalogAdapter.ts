import type { Timestamp } from 'firebase/firestore';
import {
  classifyProductGender,
  classifyTaxonomy,
  mapSubcategoryToLegacyCategory,
  normalizeBrandName,
} from './taxonomy';
import type { Category, PricePoint, Product, StoreOffer, Universe } from '../types';
import type { CatalogSnapshot } from '../types/domain';

const MONTH_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function normalize(value: string | undefined): string {
  return (value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function mapUniverse(category: Category, blob: string): Universe {
  const text = normalize(blob);
  if (
    text.includes('stoner') ||
    text.includes('420') ||
    text.includes('vintage') ||
    text.includes('archive') ||
    text.includes('arquivo') ||
    text.includes('retro') ||
    text.includes('tie-dye') ||
    text.includes('tie dye') ||
    text.includes('psychedelic') ||
    text.includes('contracultura') ||
    text.includes('90s')
  ) {
    return 'stoner-vintage';
  }
  if (
    text.includes('skate') ||
    text.includes('street') ||
    text.includes('asfalto') ||
    text.includes('cargo') ||
    text.includes('heavy') ||
    category === 'calca' ||
    category === 'tenis' ||
    category === 'moletom'
  ) {
    return 'skate';
  }
  return 'surf';
}

function formatRelativeTime(ts?: Timestamp | null): string {
  if (!ts) return 'sem data';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(Number(ts));
    const diffMs = Date.now() - date.getTime();
    const mins = Math.max(0, Math.floor(diffMs / 60000));
    if (mins < 2) return 'agora';
    if (mins < 60) return `há ${mins}min`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `há ${hours}h`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'ontem';
    if (days < 30) return `há ${days}d`;
    return `${date.getDate().toString().padStart(2, '0')}/${(date.getMonth() + 1)
      .toString()
      .padStart(2, '0')}`;
  } catch {
    return 'sem data';
  }
}

function formatMonthLabel(ts?: Timestamp | null): string {
  if (!ts) return '—';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(Number(ts));
    return `${MONTH_PT[date.getMonth()]}/${String(date.getFullYear()).slice(-2)}`;
  } catch {
    return '—';
  }
}

function safeHttpUrl(url: string | undefined): string {
  if (!url) return '#';
  const trimmed = url.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '#';
}

/**
 * Converte registros reais do Firestore (CatalogSnapshot) para o modelo
 * enxuto de vitrine e comparação da HAZE (src/types.ts).
 * Nunca inventa produtos, preços ou descontos fictícios.
 */
export function adaptCatalogToProducts(snapshot: CatalogSnapshot): Product[] {
  const brandMap = new Map(snapshot.brands.map((b) => [b.id, b]));
  const categoryMap = new Map(snapshot.categories.map((c) => [c.id, c]));
  const storeMap = new Map(snapshot.stores.map((s) => [s.id, s]));
  const variantMap = new Map(snapshot.variants.map((v) => [v.id, v]));

  const activeProducts = snapshot.products.filter((p) => p.status === 'active');

  return activeProducts.map((p) => {
    const brand = brandMap.get(p.brandId);
    const cat = categoryMap.get(p.categoryId);
    const taxonomy = classifyTaxonomy(p.name, cat?.name ?? '', cat?.slug ?? '');
    const category = mapSubcategoryToLegacyCategory(taxonomy.subcategory);
    const gender = classifyProductGender(p.name, p.description ?? '');
    const universe = mapUniverse(
      category,
      `${p.name} ${p.modelLine ?? ''} ${p.season ?? ''} ${p.description ?? ''} ${cat?.name ?? ''}`,
    );

    const productOffers = snapshot.offers.filter((o) => o.productId === p.id);
    const offerIds = new Set(productOffers.map((o) => o.id));

    const productHistory = snapshot.priceHistory
      .filter((h) => offerIds.has(h.offerId))
      .sort((a, b) => {
        const ta = a.recordedAt?.toMillis?.() ?? 0;
        const tb = b.recordedAt?.toMillis?.() ?? 0;
        return ta - tb;
      });

    // Previous price per offer derived strictly from real price history
    const highestPriceByOffer = new Map<string, number>();
    for (const h of productHistory) {
      const price = h.priceCents / 100;
      const prev = highestPriceByOffer.get(h.offerId) ?? 0;
      if (price > prev) highestPriceByOffer.set(h.offerId, price);
    }

    const mappedOffers: StoreOffer[] = productOffers
      .map((o) => {
        const store = storeMap.get(o.storeId);
        const variant = o.variantId ? variantMap.get(o.variantId) : undefined;
        const price = o.priceCents / 100;
        const histMax = highestPriceByOffer.get(o.id);
        const originalPrice = histMax && histMax > price ? histMax : undefined;
        const hasPixNote = normalize(o.confidenceNote).includes('pix');

        return {
          id: o.id,
          storeName: store?.name ?? 'Loja cadastrada',
          storeUrl: safeHttpUrl(o.offerUrl),
          price,
          originalPrice,
          pixDiscount: hasPixNote || undefined,
          sizesAvailable: variant?.size ? [variant.size] : [],
          updatedAt: formatRelativeTime(o.lastCheckedAt ?? o.updatedAt ?? o.createdAt),
          inStock: o.availability === 'in_stock',
        };
      })
      .sort((a, b) => a.price - b.price);

    // Aggregate history points by lowest price on each recorded label
    const historyByLabel = new Map<string, number>();
    for (const h of productHistory) {
      const label = formatMonthLabel(h.recordedAt ?? h.createdAt);
      const price = h.priceCents / 100;
      const existing = historyByLabel.get(label);
      if (existing === undefined || price < existing) {
        historyByLabel.set(label, price);
      }
    }
    const priceHistory: PricePoint[] = Array.from(historyByLabel.entries()).map(
      ([date, price]) => ({ date, price }),
    );

    // Compute honest catalog/availability badge strictly from real data
    let badge: string | undefined;
    const inStockCount = mappedOffers.filter((o) => o.inStock).length;
    if (inStockCount >= 2) {
      badge = `Em ${inStockCount} lojas`;
    } else if (inStockCount === 1) {
      badge = 'EM ESTOQUE';
    } else if (mappedOffers.length > 0) {
      badge = 'NOVO REGISTRO';
    }

    return {
      id: p.id,
      slug: p.slug,
      brand: normalizeBrandName(brand?.name ?? 'Independente'),
      name: p.name,
      category,
      department: taxonomy.department,
      subcategory: taxonomy.subcategory,
      ...(gender ? { gender } : {}),
      universe,
      imageUrl: safeHttpUrl(p.authorizedImageUrl),
      description:
        p.description?.trim() ||
        [p.modelLine, p.season].filter(Boolean).join(' · ') ||
        'Ficha técnica em atualização.',
      badge,
      offers: mappedOffers,
      priceHistory,
    };
  });
}

export function getMinPrice(product: Product): number | null {
  const inStock = product.offers.filter((o) => o.inStock);
  const pool = inStock.length > 0 ? inStock : product.offers;
  if (pool.length === 0) return null;
  return Math.min(...pool.map((o) => o.price));
}

export function getBestOffer(product: Product): StoreOffer | null {
  if (product.offers.length === 0) return null;
  const sorted = [...product.offers].sort((a, b) => a.price - b.price);
  const inStock = sorted.find((o) => o.inStock);
  return inStock ?? sorted[0];
}

export function formatBRLValue(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}
