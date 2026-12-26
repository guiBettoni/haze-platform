import assert from 'node:assert/strict';
import test from 'node:test';
import type { AvailabilityStatus, Offer } from '../src/types/domain';
import {
  getComparableOffersForProduct,
  getComparableOffersForVariant,
  getLowestConfirmedPrice,
  isValidOfferPrice,
} from '../src/lib/reliability';

function makeOffer(
  id: string,
  availability: AvailabilityStatus,
  priceCents: number,
  overrides: Partial<Offer> = {},
): Offer {
  return {
    id,
    productId: 'product-1',
    variantId: 'variant-1',
    storeId: `store-${id}`,
    sourceId: 'source-1',
    listingTitle: 'Produto identificado',
    offerUrl: 'https://loja.example/produto',
    priceCents,
    currency: 'BRL',
    availability,
    confidenceStatus: 'confirmed',
    createdBy: 'admin-1',
    ...overrides,
  };
}

test('separates confirmed stock, unknown, out of stock, and preorder observations', () => {
  const offers = [
    makeOffer('stock', 'in_stock', 22000),
    makeOffer('unknown', 'unknown', 18000),
    makeOffer('out', 'out_of_stock', 15000),
    makeOffer('preorder', 'preorder', 24000),
  ];
  const groups = getComparableOffersForVariant(offers, 'variant-1');

  assert.deepEqual(groups.confirmedInStock.map((row) => row.offer.id), ['stock']);
  assert.deepEqual(groups.unknownAvailability.map((row) => row.offer.id), ['unknown']);
  assert.deepEqual(groups.outOfStock.map((row) => row.offer.id), ['out']);
  assert.deepEqual(groups.preorder.map((row) => row.offer.id), ['preorder']);
  assert.equal(groups.unknownAvailability[0].stockStatus, 'availability_unknown');
});

test('lowest price reports separate in-stock and unconfirmed observations', () => {
  const groups = getLowestConfirmedPrice([
    makeOffer('stock-higher', 'in_stock', 22000),
    makeOffer('stock-lower', 'in_stock', 20000),
    makeOffer('unknown-lowest', 'unknown', 15000),
    makeOffer('out-lowest', 'out_of_stock', 12000),
  ]);

  assert.deepEqual(groups.confirmedInStock, {
    priceCents: 20000,
    currency: 'BRL',
    offerCount: 2,
    stockStatus: 'confirmed_in_stock',
  });
  assert.equal(groups.unknownAvailability?.priceCents, 15000);
  assert.equal(groups.unknownAvailability?.stockStatus, 'availability_unknown');
  assert.equal(groups.outOfStock?.priceCents, 12000);
  assert.equal(groups.preorder, null);
});

test('excludes invalid prices and unconfirmed product matches, while product lookup keeps valid unknown offers', () => {
  const offers = [
    makeOffer('valid-unknown', 'unknown', 19900),
    makeOffer('zero', 'in_stock', 0),
    makeOffer('infinite', 'in_stock', Number.POSITIVE_INFINITY),
    makeOffer('partial-match', 'in_stock', 10000, { confidenceStatus: 'partial' }),
    makeOffer('other-variant', 'in_stock', 21000, { variantId: 'variant-2' }),
  ];
  const groups = getComparableOffersForProduct(offers, 'product-1');

  assert.equal(isValidOfferPrice(offers[0]), true);
  assert.equal(isValidOfferPrice(offers[1]), false);
  assert.equal(isValidOfferPrice(offers[2]), false);
  assert.deepEqual(groups.unknownAvailability.map((row) => row.offer.id), ['valid-unknown']);
  assert.deepEqual(
    getComparableOffersForVariant(offers, 'variant-2').confirmedInStock.map((row) => row.offer.id),
    ['other-variant'],
  );
});

test('lowest price does not report invalid prices or another currency', () => {
  const groups = getLowestConfirmedPrice([
    makeOffer('zero', 'in_stock', 0),
    makeOffer('usd', 'in_stock', 1000, { currency: 'USD' }),
  ]);

  assert.equal(groups.confirmedInStock, null);
  assert.equal(groups.unknownAvailability, null);
});
