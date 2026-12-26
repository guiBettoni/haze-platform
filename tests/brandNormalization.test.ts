import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeBrandName } from '../src/lib/taxonomy';
import { mergeOffersByProduct } from '../src/services/catalogService';
import type { Product, StoreOffer } from '../src/types';

function makeProduct(brand: string, offer: StoreOffer): Product {
  return {
    id: `${brand}-${offer.id}`,
    slug: 'lost-boardshort',
    brand,
    name: 'Boardshort modelo teste',
    category: 'boardshort',
    universe: 'surf',
    imageUrl: 'https://images.example/product.webp',
    description: '',
    sku: 'LOST-12345',
    offers: [offer],
    priceHistory: [],
  };
}

function makeOffer(id: string, storeName: string): StoreOffer {
  return {
    id,
    storeName,
    storeUrl: `https://${id}.example/product`,
    price: 200,
    sizesAvailable: ['46'],
    updatedAt: 'Não confirmado',
    inStock: true,
  };
}

test('normaliza diferenças de caixa para marcas canônicas conhecidas', () => {
  assert.equal(normalizeBrandName('LOST'), 'Lost');
  assert.equal(normalizeBrandName(' lost '), 'Lost');
  assert.equal(normalizeBrandName('QUIKSILVER'), 'Quiksilver');
  assert.equal(normalizeBrandName('ripcurl'), 'Rip Curl');
  assert.equal(normalizeBrandName('MCD'), 'MCD');
});

test('padroniza a caixa de marcas novas sem alterar siglas em caixa alta', () => {
  assert.equal(normalizeBrandName('VOLCOM'), 'Volcom');
  assert.equal(normalizeBrandName('  Vans   Skate  '), 'Vans Skate');
  assert.equal(normalizeBrandName('DC'), 'DC');
});

test('canonicaliza a marca do produto mesclado e mantém suas ofertas', () => {
  const merged = mergeOffersByProduct([
    makeProduct('LOST', makeOffer('offer-a', 'Loja A')),
    makeProduct('Lost', makeOffer('offer-b', 'Loja B')),
  ]);

  assert.equal(merged.length, 1);
  assert.equal(merged[0].brand, 'Lost');
  assert.deepEqual(
    merged[0].offers.map((offer) => offer.id).sort(),
    ['offer-a', 'offer-b'],
  );
});
