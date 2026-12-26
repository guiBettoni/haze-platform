import assert from 'node:assert/strict';
import test from 'node:test';
import type { Product, StoreOffer } from '../src/types';
import { upcastLegacyCatalogV1 } from '../src/lib/catalogV2';

function makeProduct(offers: StoreOffer[]): Product {
  return {
    id: 'prod-lost-boardshort',
    slug: 'lost-boardshort',
    brand: 'Lost',
    name: 'Boardshort modelo real',
    category: 'boardshort',
    universe: 'surf',
    imageUrl: 'https://images.example/item.webp',
    description: 'Descrição preservada',
    sku: 'SKU-123',
    offers,
    priceHistory: [{ date: 'Dez/26', price: 199.9 }],
  };
}

function makeOffer(overrides: Partial<StoreOffer> = {}): StoreOffer {
  return {
    id: 'offer-1',
    storeName: 'Loja Exemplo',
    storeUrl: 'https://www.loja-exemplo.com.br/produto/item?ref=feed',
    price: 199.9,
    sizesAvailable: [' 46 ', '48'],
    updatedAt: '26/12 12:00',
    inStock: true,
    ...overrides,
  };
}

test('upcasts legacy product and offer fields without inventing variants or variant links', () => {
  const legacy = makeProduct([makeOffer({ originalPrice: 249.9, pixPrice: 189.9 })]);
  const [upcast] = upcastLegacyCatalogV1([legacy]);

  assert.equal(upcast.schemaVersion, 2);
  assert.deepEqual(upcast.variants, []);
  assert.equal(upcast.id, legacy.id);
  assert.deepEqual(upcast.priceHistory, legacy.priceHistory);
  assert.equal(upcast.offers[0].variantId, undefined);
  assert.deepEqual(upcast.offers[0].sizeObservation, {
    values: ['46', '48'],
    relationship: 'unlinked_legacy',
    confidence: 'partial',
  });
  assert.equal(upcast.offers[0].price?.amount, 199.9);
  assert.equal(upcast.offers[0].originalPrice?.amount, 249.9);
  assert.equal(upcast.offers[0].pixPrice?.amount, 189.9);
});

test('maps legacy false availability to unknown and retains incomplete price data', () => {
  const partial = makeOffer({ inStock: false, price: Number.NaN, sizesAvailable: [] });
  const [upcast] = upcastLegacyCatalogV1([makeProduct([partial])]);

  assert.equal(upcast.offers[0].availability, 'unknown');
  assert.equal(upcast.offers[0].price, null);
  assert.equal(upcast.offers[0].sizeObservation, undefined);
  assert.equal(upcast.offers[0].variantId, undefined);
  assert.equal(Number.isNaN(upcast.offers[0].legacyOffer.price), true);
  assert.deepEqual(upcast.offers[0].legacyOffer.sizesAvailable, []);
});

test('uses explicit stable storeId before normalized domain', () => {
  const offer = { ...makeOffer(), storeId: 'store-42' } as StoreOffer & { storeId: string };
  const [upcast] = upcastLegacyCatalogV1([makeProduct([offer])]);
  assert.deepEqual(upcast.offers[0].store, { kind: 'store_id', value: 'store-42' });
});

test('normalizes store identity from domain and then offer URL', () => {
  const domainOffer = {
    ...makeOffer(),
    storeDomain: 'HTTPS://WWW.Loja-Exemplo.com.br/catalogo',
  } as StoreOffer & { storeDomain: string };
  const [domainResult, urlResult] = upcastLegacyCatalogV1([
    makeProduct([domainOffer]),
    makeProduct([makeOffer()]),
  ]);

  assert.deepEqual(domainResult.offers[0].store, { kind: 'domain', value: 'loja-exemplo.com.br' });
  assert.deepEqual(urlResult.offers[0].store, { kind: 'domain', value: 'loja-exemplo.com.br' });
});

test('retains the full legacy offer and unresolved store name instead of dropping data', () => {
  const legacyOffer = makeOffer({ storeUrl: '#', pixDiscount: true });
  const [upcast] = upcastLegacyCatalogV1([makeProduct([legacyOffer])]);

  assert.deepEqual(upcast.offers[0].legacyOffer, legacyOffer);
  assert.deepEqual(upcast.offers[0].store, { kind: 'unresolved', storeName: 'Loja Exemplo' });
  assert.equal(upcast.offers[0].legacyOffer.pixDiscount, true);
  assert.equal(upcast.offers[0].storeUrl, '#');
});
