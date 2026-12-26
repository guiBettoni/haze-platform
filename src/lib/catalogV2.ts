import type {
  CatalogOfferV2,
  CatalogPriceV2,
  CatalogProductV2,
  Product,
  StoreIdentityV2,
  StoreOffer,
} from '../types';

type LegacyStoreOfferWithIdentity = StoreOffer & {
  storeId?: string;
  storeDomain?: string;
};

function normalizeStoreDomain(value: string | undefined): string | undefined {
  if (!value?.trim()) return undefined;
  try {
    const candidate = /^[a-z][a-z\d+.-]*:\/\//i.test(value.trim())
      ? value.trim()
      : `https://${value.trim()}`;
    const hostname = new URL(candidate).hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
    return hostname || undefined;
  } catch {
    return undefined;
  }
}

function getStoreIdentity(offer: LegacyStoreOfferWithIdentity): StoreIdentityV2 {
  const storeId = offer.storeId?.trim();
  if (storeId) return { kind: 'store_id', value: storeId };

  const domain = normalizeStoreDomain(offer.storeDomain) ?? normalizeStoreDomain(offer.storeUrl);
  if (domain) return { kind: 'domain', value: domain };

  return { kind: 'unresolved', storeName: offer.storeName };
}

function toLegacyPrice(value: unknown): CatalogPriceV2 | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  return { amount: value, currency: 'BRL', confidence: 'unverified_legacy' };
}

function upcastOffer(offer: StoreOffer): CatalogOfferV2 {
  const legacyOffer = offer as LegacyStoreOfferWithIdentity;
  const rawSizes = Array.isArray(legacyOffer.sizesAvailable)
    ? legacyOffer.sizesAvailable.filter((size): size is string => typeof size === 'string')
    : [];
  const observedSizes = rawSizes.map((size) => size.trim()).filter(Boolean);
  const price = toLegacyPrice(legacyOffer.price);
  const originalPrice = toLegacyPrice(legacyOffer.originalPrice);
  const pixPrice = toLegacyPrice(legacyOffer.pixPrice);

  return {
    id: legacyOffer.id,
    store: getStoreIdentity(legacyOffer),
    storeName: legacyOffer.storeName,
    storeUrl: legacyOffer.storeUrl,
    // v1 carries no confirmed variant relation. Do not infer one from sizes.
    price,
    ...(originalPrice ? { originalPrice } : {}),
    ...(pixPrice ? { pixPrice } : {}),
    availability: legacyOffer.inStock === true ? 'in_stock' : 'unknown',
    availabilityConfidence: 'legacy_boolean_ambiguous',
    ...(observedSizes.length > 0
      ? {
          sizeObservation: {
            values: observedSizes,
            relationship: 'unlinked_legacy' as const,
            confidence: 'partial' as const,
          },
        }
      : {}),
    updatedAt: legacyOffer.updatedAt,
    // Keep the full v1 offer, including fields with no v2 equivalent.
    legacyOffer: { ...legacyOffer, sizesAvailable: [...rawSizes] },
  };
}

/**
 * Pure, loss-aware conversion from the current public v1 shape to v2.
 * It deliberately creates no variants because v1 sizes are not linked to a
 * verified color, per-size price, or stable variant identifier.
 */
export function upcastLegacyCatalogV1(products: Product[]): CatalogProductV2[] {
  return products.map((product) => {
    const { offers, ...productFields } = product;
    return {
      ...productFields,
      schemaVersion: 2,
      variants: [],
      offers: offers.map(upcastOffer),
    };
  });
}
