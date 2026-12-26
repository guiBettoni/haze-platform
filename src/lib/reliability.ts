import type { AvailabilityStatus, MatchEvidence, Offer, Variant } from '../types/domain';

/**
 * Identity confidence is separate from stock confidence. These groups retain
 * confirmed, unknown, preorder, and out-of-stock offers as distinct observations.
 */
export interface ComparableOfferObservation {
  offer: Offer;
  availability: AvailabilityStatus;
  priceStatus: 'valid_observed_price';
  stockStatus:
    | 'confirmed_in_stock'
    | 'availability_unknown'
    | 'out_of_stock'
    | 'preorder';
}

export interface ComparableOfferGroups {
  confirmedInStock: ComparableOfferObservation[];
  unknownAvailability: ComparableOfferObservation[];
  outOfStock: ComparableOfferObservation[];
  preorder: ComparableOfferObservation[];
}

export interface LowestPriceObservation {
  priceCents: number;
  currency: string;
  offerCount: number;
  stockStatus: ComparableOfferObservation['stockStatus'];
}

export interface LowestPriceGroups {
  confirmedInStock: LowestPriceObservation | null;
  unknownAvailability: LowestPriceObservation | null;
  outOfStock: LowestPriceObservation | null;
  preorder: LowestPriceObservation | null;
}

/**
 * A confirmed product/variant match is required for comparison. This does not
 * by itself confirm price validity or current availability.
 */
export function isEligibleForPriceComparison(offer: Offer): boolean {
  return offer.confidenceStatus === 'confirmed' && Boolean(offer.variantId?.trim());
}

export function isValidOfferPrice(offer: Offer): boolean {
  return Number.isFinite(offer.priceCents) && offer.priceCents > 0;
}

function getStockStatus(availability: AvailabilityStatus): ComparableOfferObservation['stockStatus'] {
  switch (availability) {
    case 'in_stock':
      return 'confirmed_in_stock';
    case 'out_of_stock':
      return 'out_of_stock';
    case 'preorder':
      return 'preorder';
    case 'unknown':
      return 'availability_unknown';
  }
}

function emptyGroups(): ComparableOfferGroups {
  return {
    confirmedInStock: [],
    unknownAvailability: [],
    outOfStock: [],
    preorder: [],
  };
}

function groupComparableOffers(offers: Offer[]): ComparableOfferGroups {
  const groups = emptyGroups();

  for (const offer of offers) {
    if (!isEligibleForPriceComparison(offer) || !isValidOfferPrice(offer)) continue;
    const observation: ComparableOfferObservation = {
      offer,
      availability: offer.availability,
      priceStatus: 'valid_observed_price',
      stockStatus: getStockStatus(offer.availability),
    };

    switch (observation.stockStatus) {
      case 'confirmed_in_stock':
        groups.confirmedInStock.push(observation);
        break;
      case 'availability_unknown':
        groups.unknownAvailability.push(observation);
        break;
      case 'out_of_stock':
        groups.outOfStock.push(observation);
        break;
      case 'preorder':
        groups.preorder.push(observation);
        break;
    }
  }

  const allGroups: ComparableOfferObservation[][] = [
    groups.confirmedInStock,
    groups.unknownAvailability,
    groups.outOfStock,
    groups.preorder,
  ];
  for (const group of allGroups) {
    group.sort((a, b) => a.offer.priceCents - b.offer.priceCents);
  }
  return groups;
}

export function getComparableOffersForVariant(
  offers: Offer[],
  variantId: string,
): ComparableOfferGroups {
  return groupComparableOffers(offers.filter((offer) => offer.variantId === variantId));
}

export function getComparableOffersForProduct(
  offers: Offer[],
  productId: string,
): ComparableOfferGroups {
  return groupComparableOffers(offers.filter((offer) => offer.productId === productId));
}

function lowestFromGroup(
  observations: ComparableOfferObservation[],
): LowestPriceObservation | null {
  if (observations.length === 0) return null;
  const first = observations[0];
  return {
    priceCents: first.offer.priceCents,
    currency: first.offer.currency,
    offerCount: observations.length,
    stockStatus: first.stockStatus,
  };
}

/**
 * Returns separate lowest-price observations by stock state. Unknown stock is
 * retained as observed data and is never labeled as confirmed in stock.
 */
export function getLowestConfirmedPrice(
  offers: Offer[],
  currencyFilter = 'BRL',
): LowestPriceGroups {
  const currencyOffers = offers.filter((offer) => offer.currency === currencyFilter);
  const groups = groupComparableOffers(currencyOffers);
  return {
    confirmedInStock: lowestFromGroup(groups.confirmedInStock),
    unknownAvailability: lowestFromGroup(groups.unknownAvailability),
    outOfStock: lowestFromGroup(groups.outOfStock),
    preorder: lowestFromGroup(groups.preorder),
  };
}

export function summarizeVariantIdentifiers(variant: Variant): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [];
  if (variant.gtinEan) rows.push({ label: 'GTIN/EAN', value: variant.gtinEan });
  if (variant.mpn) rows.push({ label: 'MPN', value: variant.mpn });
  if (variant.sku) rows.push({ label: 'SKU', value: variant.sku });
  if (variant.brandInternalRef) rows.push({ label: 'Ref. da Marca', value: variant.brandInternalRef });
  return rows;
}

export function evaluateOfferEvidence(evidences: MatchEvidence[]): {
  matches: number;
  mismatches: number;
  inconclusive: number;
  hasHardMismatch: boolean;
  recommendedStatus: 'confirmed' | 'partial' | 'unconfirmed';
} {
  let matches = 0;
  let mismatches = 0;
  let inconclusive = 0;

  for (const item of evidences) {
    if (item.result === 'match') matches += 1;
    else if (item.result === 'mismatch') mismatches += 1;
    else inconclusive += 1;
  }

  const hasHardMismatch = mismatches > 0;
  const hasObjectiveMatch = evidences.some(
    (item) =>
      item.result === 'match' &&
      (item.evidenceType === 'gtin_ean' ||
        item.evidenceType === 'mpn' ||
        item.evidenceType === 'brand_internal_ref'),
  );

  if (hasHardMismatch) {
    return { matches, mismatches, inconclusive, hasHardMismatch, recommendedStatus: 'unconfirmed' };
  }
  if (hasObjectiveMatch) {
    return { matches, mismatches, inconclusive, hasHardMismatch, recommendedStatus: 'confirmed' };
  }
  if (matches > 0 || inconclusive > 0) {
    return { matches, mismatches, inconclusive, hasHardMismatch, recommendedStatus: 'partial' };
  }
  return { matches, mismatches, inconclusive, hasHardMismatch, recommendedStatus: 'unconfirmed' };
}
