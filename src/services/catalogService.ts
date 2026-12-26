import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import Fuse from 'fuse.js';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { isSafeHttpUrl, slugify } from '../lib/formatters';
import {
  CATEGORY_LABELS,
  DEPARTMENT_LABELS,
  SUBCATEGORY_LABELS,
  UNIVERSE_LABELS,
  type Category as PublicCategory,
  type CatalogProductV2,
  type Product as PublicProduct,
  type StoreOffer,
  type Universe,
} from '../types';
import { upcastLegacyCatalogV1 } from '../lib/catalogV2';
import {
  classifyProductGender,
  classifyTaxonomy,
  mapSubcategoryToLegacyCategory,
  normalizeBrandName,
  sortSizes as sortTaxonomySizes,
} from '../lib/taxonomy';
import type {
  AvailabilityHistoryEntry,
  AvailabilityStatus,
  Brand,
  BrandStatus,
  CatalogSnapshot,
  Category,
  ConfidenceStatus,
  CurrencyCode,
  DataSource,
  DataSourceStatus,
  DataSourceType,
  EvidenceResult,
  EvidenceType,
  MatchEvidence,
  Offer,
  PriceHistoryEntry,
  Product,
  ProductStatus,
  Store,
  StoreStatus,
  StoreType,
  Variant,
  VariantStatus,
} from '../types/domain';

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Autenticação necessária para alterar o catálogo.');
  }
  return uid;
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}-${ts}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function sanitizeOptional(value?: string, maxLen = 400): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : undefined;
}

function sanitizeOptionalUrl(value?: string, maxLen = 300): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim().slice(0, maxLen);
  if (!trimmed) return undefined;
  if (!isSafeHttpUrl(trimmed)) {
    throw new Error('URL inválida. Informe um endereço começando com https:// ou http://');
  }
  return trimmed;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export async function fetchCatalogSnapshot(): Promise<CatalogSnapshot> {
  try {
    const [
      brandsSnap,
      categoriesSnap,
      productsSnap,
      variantsSnap,
      storesSnap,
      sourcesSnap,
      offersSnap,
      priceHistorySnap,
      availabilityHistorySnap,
      evidencesSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'brands'), where('status', 'in', ['active', 'inactive']), limit(100))),
      getDocs(query(collection(db, 'categories'), where('sortOrder', '>=', 0), limit(100))),
      getDocs(
        query(collection(db, 'products'), where('status', 'in', ['active', 'draft', 'archived']), limit(250)),
      ),
      getDocs(query(collection(db, 'variants'), where('status', 'in', ['active', 'discontinued']), limit(500))),
      getDocs(
        query(collection(db, 'stores'), where('status', 'in', ['active', 'paused', 'inactive']), limit(100)),
      ),
      getDocs(
        query(collection(db, 'dataSources'), where('status', 'in', ['active', 'paused', 'planned']), limit(100)),
      ),
      getDocs(
        query(
          collection(db, 'offers'),
          where('confidenceStatus', 'in', ['confirmed', 'partial', 'unconfirmed']),
          limit(500),
        ),
      ),
      getDocs(query(collection(db, 'priceHistory'), where('currency', 'in', ['BRL', 'USD', 'EUR']), limit(500))),
      getDocs(
        query(
          collection(db, 'availabilityHistory'),
          where('availability', 'in', ['in_stock', 'out_of_stock', 'preorder', 'unknown']),
          limit(500),
        ),
      ),
      getDocs(
        query(
          collection(db, 'matchEvidences'),
          where('result', 'in', ['match', 'mismatch', 'inconclusive']),
          limit(500),
        ),
      ),
    ]);

    const brands = brandsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Brand, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

    const categories = categoriesSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'pt-BR'));

    const products = productsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

    const variants = variantsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Variant, 'id'>) }));

    const stores = storesSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Store, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

    const dataSources = sourcesSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DataSource, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

    const offers = offersSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Offer, 'id'>) }))
      .sort((a, b) => a.priceCents - b.priceCents);

    const priceHistory = priceHistorySnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PriceHistoryEntry, 'id'>) }))
      .sort((a, b) => (a.recordedAt?.toMillis() ?? 0) - (b.recordedAt?.toMillis() ?? 0));

    const availabilityHistory = availabilityHistorySnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AvailabilityHistoryEntry, 'id'>) }))
      .sort((a, b) => (b.recordedAt?.toMillis() ?? 0) - (a.recordedAt?.toMillis() ?? 0));

    const matchEvidences = evidencesSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<MatchEvidence, 'id'>) }))
      .sort((a, b) => (b.auditedAt?.toMillis() ?? 0) - (a.auditedAt?.toMillis() ?? 0));

    return {
      brands,
      categories,
      products,
      variants,
      stores,
      dataSources,
      offers,
      priceHistory,
      availabilityHistory,
      matchEvidences,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'catalog');
  }
}

/**
 * Inicialização explícita e factual apenas das marcas iniciais solicitadas (Lost e MCD),
 * categorias base de surfwear e conector manual auditado. Zero produtos/ofertas fictícias.
 */
export async function initializeBaseFoundation(): Promise<void> {
  const uid = requireUid();
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    const baseBrands = [
      {
        id: 'brand-lost',
        name: 'Lost',
        slug: 'lost',
        country: 'Estados Unidos',
        officialWebsite: 'https://www.lostenterprises.com',
        description: 'Marca californiana de pranchas, surfwear e streetwear.',
        status: 'active' as BrandStatus,
      },
      {
        id: 'brand-mcd',
        name: 'MCD',
        slug: 'mcd',
        country: 'Estados Unidos',
        officialWebsite: 'https://www.mcd.com.br',
        description: 'More Core Division — surfwear e streetwear de estética urbana e praiana.',
        status: 'active' as BrandStatus,
      },
    ];

    for (const b of baseBrands) {
      batch.set(
        doc(db, 'brands', b.id),
        stripUndefined({
          name: b.name,
          slug: b.slug,
          country: b.country,
          officialWebsite: b.officialWebsite,
          description: b.description,
          status: b.status,
          createdBy: uid,
          createdAt: now,
          updatedAt: now,
        }),
      );
    }

    const baseCategories = [
      { id: 'cat-camisetas', name: 'Camisetas', slug: 'camisetas', sortOrder: 10 },
      { id: 'cat-boardshorts', name: 'Boardshorts', slug: 'boardshorts', sortOrder: 20 },
      { id: 'cat-moletons', name: 'Moletons', slug: 'moletons', sortOrder: 30 },
      { id: 'cat-jaquetas', name: 'Jaquetas', slug: 'jaquetas', sortOrder: 40 },
      { id: 'cat-calcas-bermudas', name: 'Calças e Bermudas', slug: 'calcas-e-bermudas', sortOrder: 50 },
      { id: 'cat-acessorios', name: 'Bonés e Acessórios', slug: 'bones-e-acessorios', sortOrder: 60 },
    ];

    for (const c of baseCategories) {
      batch.set(doc(db, 'categories', c.id), {
        name: c.name,
        slug: c.slug,
        sortOrder: c.sortOrder,
        createdBy: uid,
        createdAt: now,
        updatedAt: now,
      });
    }

    batch.set(doc(db, 'dataSources', 'src-manual-audit'), {
      name: 'Cadastro Manual Auditado',
      connectorKey: 'manual_audit_entry',
      sourceType: 'manual_entry' as DataSourceType,
      licenseNote: 'Registros conferidos manualmente por administrador com origem documentada.',
      syncFrequency: 'Sob demanda',
      status: 'active' as DataSourceStatus,
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'foundation');
  }
}

// --- CRUD: Brands ---
export async function createBrand(input: {
  name: string;
  country?: string;
  officialWebsite?: string;
  description?: string;
  status: BrandStatus;
}): Promise<string> {
  const uid = requireUid();
  const slug = slugify(input.name);
  if (!slug) throw new Error('Nome da marca inválido.');
  const id = `brand-${slug}`;
  try {
    await setDoc(
      doc(db, 'brands', id),
      stripUndefined({
        name: input.name.trim().slice(0, 80),
        slug: slug.slice(0, 80),
        country: sanitizeOptional(input.country, 80),
        officialWebsite: sanitizeOptionalUrl(input.officialWebsite, 300),
        description: sanitizeOptional(input.description, 600),
        status: input.status,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `brands/${id}`);
  }
}

export async function removeDocument(collectionName: string, id: string): Promise<void> {
  requireUid();
  try {
    await deleteDoc(doc(db, collectionName, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${collectionName}/${id}`);
  }
}

// --- CRUD: Categories ---
export async function createCategory(input: {
  name: string;
  parentId?: string;
  description?: string;
  sortOrder: number;
}): Promise<string> {
  const uid = requireUid();
  const slug = slugify(input.name);
  if (!slug) throw new Error('Nome da categoria inválido.');
  const id = `cat-${slug}`;
  try {
    await setDoc(
      doc(db, 'categories', id),
      stripUndefined({
        name: input.name.trim().slice(0, 80),
        slug: slug.slice(0, 80),
        parentId: sanitizeOptional(input.parentId, 128),
        description: sanitizeOptional(input.description, 400),
        sortOrder: Math.max(0, Math.min(10000, Number(input.sortOrder) || 0)),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `categories/${id}`);
  }
}

// --- CRUD: Products ---
export async function createProduct(input: {
  brandId: string;
  categoryId: string;
  name: string;
  brandInternalRef?: string;
  mpn?: string;
  modelLine?: string;
  season?: string;
  description?: string;
  authorizedImageUrl?: string;
  imageSourceNote?: string;
  status: ProductStatus;
}): Promise<string> {
  const uid = requireUid();
  const slug = slugify(input.name);
  if (!slug) throw new Error('Nome do produto inválido.');
  const id = makeDocId('prod');
  try {
    await setDoc(
      doc(db, 'products', id),
      stripUndefined({
        brandId: input.brandId,
        categoryId: input.categoryId,
        name: input.name.trim().slice(0, 160),
        slug: slug.slice(0, 160),
        brandInternalRef: sanitizeOptional(input.brandInternalRef, 100),
        mpn: sanitizeOptional(input.mpn, 100),
        modelLine: sanitizeOptional(input.modelLine, 100),
        season: sanitizeOptional(input.season, 60),
        description: sanitizeOptional(input.description, 1200),
        authorizedImageUrl: sanitizeOptionalUrl(input.authorizedImageUrl, 500),
        imageSourceNote: sanitizeOptional(input.imageSourceNote, 300),
        status: input.status,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `products/${id}`);
  }
}

// --- CRUD: Variants ---
export async function createVariant(input: {
  productId: string;
  brandId: string;
  size: string;
  color: string;
  printName?: string;
  sku?: string;
  mpn?: string;
  gtinEan?: string;
  brandInternalRef?: string;
  fitNote?: string;
  status: VariantStatus;
}): Promise<string> {
  const uid = requireUid();
  const id = makeDocId('var');
  try {
    await setDoc(
      doc(db, 'variants', id),
      stripUndefined({
        productId: input.productId,
        brandId: input.brandId,
        size: input.size.trim().slice(0, 40),
        color: input.color.trim().slice(0, 60),
        printName: sanitizeOptional(input.printName, 100),
        sku: sanitizeOptional(input.sku, 100),
        mpn: sanitizeOptional(input.mpn, 100),
        gtinEan: sanitizeOptional(input.gtinEan, 20),
        brandInternalRef: sanitizeOptional(input.brandInternalRef, 100),
        fitNote: sanitizeOptional(input.fitNote, 200),
        status: input.status,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `variants/${id}`);
  }
}

// --- CRUD: Stores ---
export async function createStore(input: {
  name: string;
  domain: string;
  officialUrl?: string;
  storeType: StoreType;
  country?: string;
  dataPolicyNote?: string;
  status: StoreStatus;
}): Promise<string> {
  const uid = requireUid();
  const slug = slugify(input.name);
  if (!slug) throw new Error('Nome da loja inválido.');
  const id = `store-${slug}`;
  try {
    await setDoc(
      doc(db, 'stores', id),
      stripUndefined({
        name: input.name.trim().slice(0, 120),
        slug: slug.slice(0, 120),
        domain: input.domain.trim().toLowerCase().slice(0, 160),
        officialUrl: sanitizeOptionalUrl(input.officialUrl, 300),
        storeType: input.storeType,
        country: sanitizeOptional(input.country, 60),
        dataPolicyNote: sanitizeOptional(input.dataPolicyNote, 500),
        status: input.status,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `stores/${id}`);
  }
}

// --- CRUD: Data Sources ---
export async function createDataSource(input: {
  name: string;
  connectorKey: string;
  sourceType: DataSourceType;
  allowedBaseUrl?: string;
  licenseNote?: string;
  syncFrequency?: string;
  status: DataSourceStatus;
}): Promise<string> {
  const uid = requireUid();
  const key = input.connectorKey
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 80);
  if (!key) throw new Error('Chave do conector inválida.');
  const id = makeDocId('src');
  try {
    await setDoc(
      doc(db, 'dataSources', id),
      stripUndefined({
        name: input.name.trim().slice(0, 120),
        connectorKey: key,
        sourceType: input.sourceType,
        allowedBaseUrl: sanitizeOptionalUrl(input.allowedBaseUrl, 300),
        licenseNote: sanitizeOptional(input.licenseNote, 500),
        syncFrequency: sanitizeOptional(input.syncFrequency, 60),
        status: input.status,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `dataSources/${id}`);
  }
}

// --- CRUD: Offers + Automatic History Snapshot ---
export async function createOffer(input: {
  productId: string;
  variantId?: string;
  storeId: string;
  sourceId: string;
  storeSku?: string;
  listingTitle: string;
  offerUrl: string;
  priceCents: number;
  currency: CurrencyCode;
  availability: AvailabilityStatus;
  confidenceStatus: ConfidenceStatus;
  confidenceNote?: string;
}): Promise<string> {
  const uid = requireUid();
  const safeUrl = sanitizeOptionalUrl(input.offerUrl, 500);
  if (!safeUrl) throw new Error('URL da oferta é obrigatória.');
  if (input.confidenceStatus === 'confirmed' && !input.variantId) {
    throw new Error('Uma oferta confirmada precisa estar vinculada a uma variante específica.');
  }
  const id = makeDocId('offer');
  const priceCents = Math.max(0, Math.round(input.priceCents));
  const nowTs = Timestamp.now();

  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'offers', id),
      stripUndefined({
        productId: input.productId,
        variantId: sanitizeOptional(input.variantId, 128),
        storeId: input.storeId,
        sourceId: input.sourceId,
        storeSku: sanitizeOptional(input.storeSku, 100),
        listingTitle: input.listingTitle.trim().slice(0, 200),
        offerUrl: safeUrl,
        priceCents,
        currency: input.currency,
        availability: input.availability,
        confidenceStatus: input.confidenceStatus,
        confidenceNote: sanitizeOptional(input.confidenceNote, 400),
        lastCheckedAt: nowTs,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );

    batch.set(doc(db, 'priceHistory', makeDocId('ph')), {
      offerId: id,
      sourceId: input.sourceId,
      priceCents,
      currency: input.currency,
      recordedAt: nowTs,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'availabilityHistory', makeDocId('ah')), {
      offerId: id,
      sourceId: input.sourceId,
      availability: input.availability,
      recordedAt: nowTs,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `offers/${id}`);
  }
}

export async function updateOfferSnapshot(input: {
  offerId: string;
  sourceId: string;
  priceCents: number;
  currency: CurrencyCode;
  availability: AvailabilityStatus;
  confidenceStatus: ConfidenceStatus;
  variantId?: string;
  confidenceNote?: string;
}): Promise<void> {
  const uid = requireUid();
  if (input.confidenceStatus === 'confirmed' && !input.variantId) {
    throw new Error('Uma oferta confirmada precisa estar vinculada a uma variante específica.');
  }
  const priceCents = Math.max(0, Math.round(input.priceCents));
  const nowTs = Timestamp.now();

  try {
    const batch = writeBatch(db);
    batch.update(
      doc(db, 'offers', input.offerId),
      stripUndefined({
        sourceId: input.sourceId,
        priceCents,
        currency: input.currency,
        availability: input.availability,
        confidenceStatus: input.confidenceStatus,
        variantId: input.variantId ? input.variantId : '',
        confidenceNote: sanitizeOptional(input.confidenceNote, 400),
        lastCheckedAt: nowTs,
        updatedAt: serverTimestamp(),
      }),
    );
    batch.set(doc(db, 'priceHistory', makeDocId('ph')), {
      offerId: input.offerId,
      sourceId: input.sourceId,
      priceCents,
      currency: input.currency,
      recordedAt: nowTs,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'availabilityHistory', makeDocId('ah')), {
      offerId: input.offerId,
      sourceId: input.sourceId,
      availability: input.availability,
      recordedAt: nowTs,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `offers/${input.offerId}`);
  }
}

// --- CRUD: Match Evidences ---
export async function createMatchEvidence(input: {
  offerId: string;
  variantId: string;
  sourceId: string;
  evidenceType: EvidenceType;
  sourceValue: string;
  expectedValue: string;
  result: EvidenceResult;
  auditorNote?: string;
}): Promise<string> {
  const uid = requireUid();
  const id = makeDocId('ev');
  try {
    await setDoc(
      doc(db, 'matchEvidences', id),
      stripUndefined({
        offerId: input.offerId,
        variantId: input.variantId,
        sourceId: input.sourceId,
        evidenceType: input.evidenceType,
        sourceValue: input.sourceValue.trim().slice(0, 120),
        expectedValue: input.expectedValue.trim().slice(0, 120),
        result: input.result,
        auditorNote: sanitizeOptional(input.auditorNote, 500),
        auditedAt: Timestamp.now(),
        createdBy: uid,
        createdAt: serverTimestamp(),
      }),
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `matchEvidences/${id}`);
  }
}

export async function updateBrandStatus(brandId: string, status: BrandStatus): Promise<void> {
  requireUid();
  try {
    await updateDoc(doc(db, 'brands', brandId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `brands/${brandId}`);
  }
}

// --- Public Catalog Feed Layer (JSON / API / Supabase + cross-store merge) ---

const VALID_CATEGORIES = new Set<PublicCategory>([
  'camiseta',
  'boardshort',
  'moletom',
  'calca',
  'acessorios',
  'tenis',
]);

const VALID_UNIVERSES = new Set<Universe>(['skate', 'surf', 'stoner-vintage']);

const NOISE_WORDS = new Set([
  'masculino',
  'masculina',
  'feminino',
  'feminina',
  'unissex',
  'original',
  'oficial',
  'colecao',
  'lancamento',
]);

function normalizeTextBasic(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Converte variações de lojas ("Tam 42", "42 - Preto", "G - Unico", "GG/XL")
 * para os padrões limpos: PP, P, M, G, GG, XG, U, 36..48.
 */
export function normalizeSizeToken(raw: string): string | null {
  if (!raw) return null;
  const parts = raw.split(/\s*[-/|]\s*/);
  for (const part of parts) {
    const cleaned = normalizeTextBasic(part)
      .replace(/\b(tam|tamanho|size|num|numero|br|brasil|usa)\b\.?/gi, ' ')
      .replace(/[^a-z0-9]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();

    if (!cleaned) continue;

    const numericMatch = cleaned.match(/(?:^|\s)(\d{1,3}(?:[.,]\d+)?)(?:\s|$)/);
    if (numericMatch) return numericMatch[1].replace(',', '.');

    return cleaned.split(' ')[0];
  }
  return null;
}

function sortSizes(sizes: string[]): string[] {
  return sortTaxonomySizes(sizes);
}

/**
 * Gera uma chave determinística de cruzamento entre lojas a partir de marca + modelo,
 * removendo acentos, pontuação e palavras de cor/gênero para agrupar o mesmo produto.
 */
export function normalizeProductKey(brand: string, name: string): string {
  const brandNorm = normalizeTextBasic(brand).replace(/[^a-z0-9]/g, '');
  const tokens = normalizeTextBasic(name)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 0 && !NOISE_WORDS.has(t) && t !== brandNorm);

  const uniqueTokens = Array.from(new Set(tokens)).sort();
  return `${brandNorm}::${uniqueTokens.join('-')}`;
}

function sanitizeOffer(raw: StoreOffer): StoreOffer | null {
  if (!raw || typeof raw.price !== 'number' || !Number.isFinite(raw.price) || raw.price <= 0) {
    return null;
  }
  const safeUrl = raw.storeUrl && isSafeHttpUrl(raw.storeUrl) ? raw.storeUrl.trim() : '#';
  const normalizedSizes = Array.from(
    new Set(
      (Array.isArray(raw.sizesAvailable) ? raw.sizesAvailable : [])
        .map((s) => normalizeSizeToken(String(s)) ?? String(s).trim().toUpperCase())
        .filter((s) => s.length > 0 && s.length <= 8),
    ),
  );

  return {
    id: String(raw.id || makeDocId('off')),
    storeName: String(raw.storeName || 'Loja online').trim(),
    storeUrl: safeUrl,
    price: raw.price,
    originalPrice:
      typeof raw.originalPrice === 'number' && raw.originalPrice > raw.price
        ? raw.originalPrice
        : undefined,
    pixPrice:
      typeof raw.pixPrice === 'number' && Number.isFinite(raw.pixPrice) && raw.pixPrice > 0 && raw.pixPrice < raw.price
        ? raw.pixPrice
        : undefined,
    pixDiscount: Boolean(raw.pixDiscount) || undefined,
    sizesAvailable: sortSizes(normalizedSizes),
    updatedAt: String(raw.updatedAt || 'atualizado recentemente'),
    inStock: Boolean(raw.inStock),
  };
}

function isValidCatalogImage(url: string | undefined): boolean {
  if (!url) return false;
  const lower = url.trim().toLowerCase();
  if (!lower.startsWith('https://') && !lower.startsWith('http://')) return false;
  if (
    lower.includes('base64') ||
    lower.includes('empty-placeholder') ||
    lower.includes('blank.gif') ||
    lower.includes('spacer.gif') ||
    lower.includes('placeholder.')
  ) {
    return false;
  }
  return true;
}

function getMergeMatchKey(item: PublicProduct): string {
  const gtin = (item.gtin13 ?? '').replace(/\D/g, '');
  if (gtin.length >= 12) return `gtin::${gtin}`;
  const sku = normalizeTextBasic(item.sku ?? '').replace(/[^a-z0-9]/g, '');
  if (sku.length >= 5) return `sku::${normalizeTextBasic(item.brand).replace(/[^a-z0-9]/g, '')}::${sku}`;
  return `name::${normalizeProductKey(item.brand, item.name)}`;
}

function consolidateOffersByStore(offers: StoreOffer[]): StoreOffer[] {
  const offerMap = new Map<string, StoreOffer>();

  for (const o of offers) {
    if (!o || typeof o.price !== 'number' || !Number.isFinite(o.price) || o.price <= 0) {
      continue;
    }
    const storeKey = normalizeTextBasic(o.storeName);
    if (!storeKey) continue;
    const prev = offerMap.get(storeKey);
    if (!prev) {
      offerMap.set(storeKey, o);
      continue;
    }

    const prevValidInStock = prev.inStock && prev.price > 0;
    const curValidInStock = o.inStock && o.price > 0;

    let winner: StoreOffer;
    if (curValidInStock && !prevValidInStock) {
      winner = o;
    } else if (prevValidInStock && !curValidInStock) {
      winner = prev;
    } else {
      winner = o.price < prev.price ? o : prev;
    }

    const other = winner === o ? prev : o;
    const unifiedSizes =
      curValidInStock && prevValidInStock
        ? sortSizes(Array.from(new Set([...prev.sizesAvailable, ...o.sizesAvailable])))
        : winner.sizesAvailable;

    const maxOriginal = Math.max(
      prev.originalPrice && prev.originalPrice > winner.price ? prev.originalPrice : 0,
      o.originalPrice && o.originalPrice > winner.price ? o.originalPrice : 0,
    );

    const pixCandidates = [prev.pixPrice, o.pixPrice].filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0 && v < winner.price,
    );
    const bestPixPrice = pixCandidates.length > 0 ? Math.min(...pixCandidates) : undefined;

    offerMap.set(storeKey, {
      ...winner,
      originalPrice: maxOriginal > winner.price ? maxOriginal : undefined,
      pixPrice: bestPixPrice,
      pixDiscount: Boolean(bestPixPrice) || winner.pixDiscount || other.pixDiscount || undefined,
      inStock: prevValidInStock || curValidInStock,
      sizesAvailable: unifiedSizes,
    });
  }

  return Array.from(offerMap.values());
}

/**
 * Agrupa ofertas de lojas diferentes prioritariamente por `gtin13`/`sku`
 * (ou `marca + título normalizado`, preservando cores distintas), consolidando
 * no máximo 1 oferta por loja (menor preço válido em estoque + tamanhos unificados).
 */
export function mergeOffersByProduct(incoming: PublicProduct[]): PublicProduct[] {
  const grouped = new Map<string, PublicProduct>();

  for (const rawItem of incoming) {
    if (!rawItem || !rawItem.name || !rawItem.brand) continue;
    const item: PublicProduct = { ...rawItem, brand: normalizeBrandName(rawItem.brand) };
    const key = getMergeMatchKey(item);

    const sanitizedOffers: StoreOffer[] = [];
    for (const rawOffer of Array.isArray(item.offers) ? item.offers : []) {
      const cleaned = sanitizeOffer(rawOffer);
      if (cleaned) sanitizedOffers.push(cleaned);
    }

    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, {
        ...item,
        imageUrl: isValidCatalogImage(item.imageUrl) ? item.imageUrl : '',
        offers: consolidateOffersByStore(sanitizedOffers),
        priceHistory: Array.isArray(item.priceHistory) ? [...item.priceHistory] : [],
      });
      continue;
    }

    const consolidatedOffers = consolidateOffersByStore([...existing.offers, ...sanitizedOffers]);

    const historyMap = new Map<string, number>();
    for (const pt of [...existing.priceHistory, ...(Array.isArray(item.priceHistory) ? item.priceHistory : [])]) {
      if (!pt?.date || typeof pt.price !== 'number' || pt.price <= 0) continue;
      const cur = historyMap.get(pt.date);
      if (cur === undefined || pt.price < cur) {
        historyMap.set(pt.date, pt.price);
      }
    }

    const bestImage = isValidCatalogImage(existing.imageUrl)
      ? existing.imageUrl
      : isValidCatalogImage(item.imageUrl)
        ? item.imageUrl
        : '';

    const bestDescription =
      (item.description?.trim().length ?? 0) > (existing.description?.trim().length ?? 0)
        ? item.description.trim()
        : existing.description;

    const latestVerified =
      (item.lastVerifiedAt ?? '') > (existing.lastVerifiedAt ?? '')
        ? item.lastVerifiedAt
        : existing.lastVerifiedAt;

    grouped.set(key, {
      ...existing,
      sku: existing.sku ?? item.sku,
      gtin13: existing.gtin13 ?? item.gtin13,
      imageUrl: bestImage,
      description: bestDescription,
      lastVerifiedAt: latestVerified,
      offers: consolidatedOffers,
      priceHistory: Array.from(historyMap.entries()).map(([date, price]) => ({ date, price })),
    });
  }

  const merged = Array.from(grouped.values()).map((product) => {
    const sortedOffers = [...product.offers].sort((a, b) => a.price - b.price);
    const inStockOffers = sortedOffers.filter((o) => o.inStock);
    const pricePool = inStockOffers.length > 0 ? inStockOffers : sortedOffers;
    const lowestPrice = pricePool.length > 0 ? Math.min(...pricePool.map((o) => o.price)) : undefined;

    let discountPercent: number | undefined;
    if (lowestPrice !== undefined) {
      const highestOriginal = Math.max(
        0,
        ...pricePool.map((o) => (o.originalPrice && o.originalPrice > o.price ? o.originalPrice : 0)),
      );
      if (highestOriginal > lowestPrice) {
        discountPercent = Math.round(((highestOriginal - lowestPrice) / highestOriginal) * 100);
      }
    }

    const inStockStores = new Set(inStockOffers.map((o) => normalizeTextBasic(o.storeName)));
    let badge: string | undefined;
    if (inStockStores.size >= 2) {
      badge = `Em ${inStockStores.size} lojas`;
    } else if (inStockStores.size === 1) {
      badge = 'EM ESTOQUE';
    } else if (sortedOffers.length > 0) {
      badge = 'NOVO REGISTRO';
    }

    return {
      ...product,
      offers: sortedOffers,
      lowestPrice,
      discountPercent,
      lastVerifiedAt: product.lastVerifiedAt,
      badge,
    };
  });

  return ensureUniqueProductIds(merged);
}

function sanitizeIdToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function ensureUniqueProductIds<
  T extends { id: string; gtin13?: string; sku?: string; offers: Array<{ storeUrl: string }> },
>(products: T[]): T[] {
  const counts = new Map<string, number>();
  for (const product of products) {
    counts.set(product.id, (counts.get(product.id) ?? 0) + 1);
  }

  const usedIds = new Set<string>();
  // Reserve non-colliding IDs first so unique items never change IDs.
  for (const product of products) {
    if ((counts.get(product.id) ?? 0) === 1) {
      usedIds.add(product.id);
    }
  }

  return products.map((product) => {
    if ((counts.get(product.id) ?? 0) === 1) {
      return product;
    }

    const gtinDigits = product.gtin13 ? product.gtin13.replace(/\D/g, '') : '';
    const skuToken = product.sku ? sanitizeIdToken(product.sku) : '';
    const urlTail = (() => {
      const firstUrl = product.offers[0]?.storeUrl;
      if (!firstUrl) return '';
      try {
        const segments = new URL(firstUrl).pathname.split('/').filter(Boolean);
        return sanitizeIdToken(segments[segments.length - 1] ?? '');
      } catch {
        return '';
      }
    })();

    const candidates: string[] = [];
    if (gtinDigits.length >= 6) candidates.push(`${product.id}-${gtinDigits.slice(-6)}`);
    if (gtinDigits) candidates.push(`${product.id}-${gtinDigits}`);
    if (skuToken) candidates.push(`${product.id}-${skuToken}`);
    if (urlTail) candidates.push(`${product.id}-${urlTail}`);

    let uniqueId = candidates.find((candidate) => !usedIds.has(candidate));
    if (!uniqueId) {
      let counter = 2;
      while (usedIds.has(`${product.id}-${counter}`)) {
        counter += 1;
      }
      uniqueId = `${product.id}-${counter}`;
    }

    usedIds.add(uniqueId);
    return uniqueId === product.id ? product : { ...product, id: uniqueId };
  });
}

function validateExternalProduct(raw: unknown): PublicProduct | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || typeof obj.brand !== 'string' || typeof obj.name !== 'string') {
    return null;
  }

  const imageUrl = typeof obj.imageUrl === 'string' && isValidCatalogImage(obj.imageUrl) ? obj.imageUrl : '';
  if (!imageUrl) return null;

  const rawCategory = VALID_CATEGORIES.has(obj.category as PublicCategory)
    ? (obj.category as PublicCategory)
    : 'camiseta';
  const universe = VALID_UNIVERSES.has(obj.universe as Universe)
    ? (obj.universe as Universe)
    : 'surf';
  const offers = Array.isArray(obj.offers) ? (obj.offers as StoreOffer[]) : [];
  const name = obj.name.trim();
  const taxonomy = classifyTaxonomy(name, rawCategory, offers[0]?.storeUrl ?? '');
  const category = mapSubcategoryToLegacyCategory(taxonomy.subcategory);
  const gender = classifyProductGender(name, typeof obj.description === 'string' ? obj.description : '');

  return {
    id: obj.id,
    slug: typeof obj.slug === 'string' && obj.slug ? obj.slug : slugify(`${obj.brand}-${name}`),
    brand: normalizeBrandName(obj.brand),
    name,
    category,
    department: taxonomy.department,
    subcategory: taxonomy.subcategory,
    ...(gender ? { gender } : {}),
    universe,
    imageUrl,
    description: typeof obj.description === 'string' ? obj.description.trim() : '',
    badge: typeof obj.badge === 'string' ? obj.badge : undefined,
    sku: typeof obj.sku === 'string' ? obj.sku : undefined,
    gtin13: typeof obj.gtin13 === 'string' ? obj.gtin13 : undefined,
    lowestPrice: typeof obj.lowestPrice === 'number' ? obj.lowestPrice : undefined,
    discountPercent: typeof obj.discountPercent === 'number' ? obj.discountPercent : undefined,
    lastVerifiedAt: typeof obj.lastVerifiedAt === 'string' ? obj.lastVerifiedAt : undefined,
    offers,
    priceHistory: Array.isArray(obj.priceHistory)
      ? (obj.priceHistory as PublicProduct['priceHistory'])
      : [],
  };
}

export interface FetchCatalogOptions {
  endpoint?: string;
  firestoreProducts?: PublicProduct[];
  signal?: AbortSignal;
}

export interface FetchExternalCatalogOptions {
  endpoint?: string;
  signal?: AbortSignal;
}

/**
 * Carrega o catálogo público a partir de JSON externo/API/Supabase (padrão: `/catalog.json`),
 * mescla opcionalmente com registros do Firestore via `mergeOffersByProduct` e faz fallback
 * limpo para array vazio se ainda não houver dados disponíveis.
 */
export async function fetchExternalCatalog(
  options: FetchExternalCatalogOptions = {},
): Promise<PublicProduct[]> {
  const configuredUrl = (import.meta.env?.VITE_CATALOG_API_URL as string | undefined)?.trim();
  const endpoint = options.endpoint || configuredUrl || '/catalog.json';
  const externalProducts: PublicProduct[] = [];

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: options.signal,
    });

    if (response.ok) {
      const contentType = response.headers.get('content-type') ?? '';
      if (contentType.includes('application/json') || endpoint.endsWith('.json')) {
        const data: unknown = await response.json();
        const rows = Array.isArray(data)
          ? data
          : data && typeof data === 'object' && Array.isArray((data as { products?: unknown }).products)
            ? (data as { products: unknown[] }).products
            : [];

        for (const row of rows) {
          const parsed = validateExternalProduct(row);
          if (parsed) externalProducts.push(parsed);
        }
      }
    }
  } catch (err) {
    // Graceful fallback: keep app functional with Firestore items or honest empty state
    if ((err as { name?: string })?.name !== 'AbortError') {
      console.info('Catálogo externo indisponível ou ainda não gerado; usando fallback limpo.');
    }
  }

  return externalProducts;
}

/** Merge already loaded sources in memory without performing another fetch. */
export function mergeCatalogSources(
  externalProducts: PublicProduct[],
  firestoreProducts: PublicProduct[] = [],
): PublicProduct[] {
  const combined = [...externalProducts, ...firestoreProducts];
  if (combined.length === 0) return [];
  return mergeOffersByProduct(combined);
}

/** Compatibility API for callers that still want fetch plus merge in one call. */
export async function fetchCatalog(options: FetchCatalogOptions = {}): Promise<PublicProduct[]> {
  const externalProducts = await fetchExternalCatalog(options);
  return mergeCatalogSources(externalProducts, options.firestoreProducts ?? []);
}

/** Read-only v2 projection for diagnostics; the storefront continues to use v1. */
export async function fetchCatalogV2ForDiagnostics(
  options: FetchCatalogOptions = {},
): Promise<CatalogProductV2[]> {
  return upcastLegacyCatalogV1(await fetchCatalog(options));
}

// --- Smart Frontend Search (Fuse.js + Surfwear Synonyms + Accent Normalization) ---

const SURFWEAR_SYNONYM_GROUPS: string[][] = [
  ['boardshort', 'boardshorts', 'bermuda', 'bermudas', 'bermuda agua', 'bermuda tactel', 'bermuda praia', 'bermuda surf', 'short agua'],
  ['boardwalk', 'bermuda sarja', 'bermuda passeio', 'bermuda chino'],
  ['tee', 't-shirt', 'tshirt', 'camiseta', 'camisetas', 'peita', 'regata'],
  ['jaqueta', 'jaquetas', 'corta vento', 'windbreaker', 'puffer', 'casaco'],
  ['hoodie', 'moletom', 'moletons', 'canguru', 'careca', 'blusao', 'tricot'],
  ['calca', 'calcas', 'cargo', 'chino', 'jogger', 'jeans', 'denim'],
  ['dad cap', 'bone', 'bones', 'snapback', 'cap', 'dad hat', 'beanie', 'touca', 'flexfit'],
  ['mochila', 'bolsa', 'shoulder bag', 'pochete', 'estojo'],
  ['carteira', 'wallet', 'meia', 'meias'],
  ['chinelo', 'chinelos', 'slide', 'birken', 'sandalia'],
  ['tenis', 'sneaker', 'skate shoe', 'calcado'],
  ['wetsuit', 'neoprene', 'long john', 'short john', 'lycra'],
];

function expandSearchTerms(rawQuery: string): string[] {
  const normalized = normalizeTextBasic(rawQuery);
  if (!normalized) return [];
  const terms = new Set<string>([normalized]);

  for (const group of SURFWEAR_SYNONYM_GROUPS) {
    const matched = group.some(
      (phrase) => normalized.includes(phrase) || phrase.includes(normalized),
    );
    if (matched) {
      for (const phrase of group) terms.add(phrase);
    }
  }
  return Array.from(terms);
}

function buildSearchText(product: PublicProduct): string {
  const deptLabel = product.department ? DEPARTMENT_LABELS[product.department] : '';
  const subLabel = product.subcategory ? SUBCATEGORY_LABELS[product.subcategory] : '';
  const base = normalizeTextBasic(
    `${product.brand} ${product.name} ${product.description} ${deptLabel} ${subLabel} ${CATEGORY_LABELS[product.category]} ${product.category} ${UNIVERSE_LABELS[product.universe]} ${product.offers.map((o) => o.storeName).join(' ')}`,
  );

  // Attach synonym tags for the product's category so Fuse matches natural slang seamlessly
  const extraSynonyms: string[] = [];
  for (const group of SURFWEAR_SYNONYM_GROUPS) {
    if (group.some((phrase) => base.includes(phrase))) {
      extraSynonyms.push(...group);
    }
  }

  return `${base} ${extraSynonyms.join(' ')}`;
}

/**
 * Busca instantânea em memória com Fuse.js (fuzzy + sem acentos + dicionário de sinônimos).
 */
export function searchCatalogProducts(products: PublicProduct[], rawQuery: string): PublicProduct[] {
  const trimmed = rawQuery.trim();
  if (!trimmed || products.length === 0) return products;

  const indexed = products.map((product) => ({
    product,
    brand: normalizeTextBasic(product.brand),
    name: normalizeTextBasic(product.name),
    searchable: buildSearchText(product),
  }));

  const fuse = new Fuse(indexed, {
    includeScore: true,
    threshold: 0.35,
    ignoreLocation: true,
    minMatchCharLength: 2,
    keys: [
      { name: 'name', weight: 0.45 },
      { name: 'brand', weight: 0.35 },
      { name: 'searchable', weight: 0.2 },
    ],
  });

  const expandedQueries = expandSearchTerms(trimmed);
  const bestScoreById = new Map<string, number>();

  for (const term of expandedQueries) {
    const hits = fuse.search(term);
    for (const hit of hits) {
      const id = hit.item.product.id;
      const score = hit.score ?? 1;
      const prev = bestScoreById.get(id);
      if (prev === undefined || score < prev) {
        bestScoreById.set(id, score);
      }
    }
  }

  return products
    .filter((p) => bestScoreById.has(p.id))
    .sort((a, b) => (bestScoreById.get(a.id) ?? 1) - (bestScoreById.get(b.id) ?? 1));
}

