import type { MatchEvidence, Offer, Variant } from '../types/domain';

/**
 * Regra central de confiabilidade da plataforma:
 * - Somente ofertas com classificação "confirmed" e vinculadas a uma variante existente
 *   podem participar da comparação de preços e cálculo de menor preço.
 * - Semelhança visual, nome parecido ou imagem nunca servem como prova de identidade.
 */
export function isEligibleForPriceComparison(offer: Offer): boolean {
  return offer.confidenceStatus === 'confirmed' && Boolean(offer.variantId && offer.variantId.trim().length > 0);
}

export function getComparableOffersForVariant(offers: Offer[], variantId: string): Offer[] {
  return offers
    .filter((offer) => offer.variantId === variantId && isEligibleForPriceComparison(offer))
    .sort((a, b) => a.priceCents - b.priceCents);
}

export function getComparableOffersForProduct(offers: Offer[], productId: string): Offer[] {
  return offers
    .filter((offer) => offer.productId === productId && isEligibleForPriceComparison(offer))
    .sort((a, b) => a.priceCents - b.priceCents);
}

export function getLowestConfirmedPrice(
  offers: Offer[],
  currencyFilter = 'BRL',
): { priceCents: number; currency: string; offerCount: number } | null {
  const eligible = offers.filter(
    (offer) =>
      isEligibleForPriceComparison(offer) &&
      offer.currency === currencyFilter &&
      offer.availability !== 'out_of_stock',
  );
  if (eligible.length === 0) return null;
  const sorted = [...eligible].sort((a, b) => a.priceCents - b.priceCents);
  return {
    priceCents: sorted[0].priceCents,
    currency: sorted[0].currency,
    offerCount: eligible.length,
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
