import assert from 'node:assert/strict';
import test from 'node:test';
import type { Product } from '../src/types';
import { fetchExternalCatalog, mergeCatalogSources } from '../src/services/catalogService';

function makeOffer(id: string, storeName: string) {
  return {
    id,
    storeName,
    storeUrl: `https://${storeName.toLowerCase().replaceAll(' ', '')}.example/item`,
    price: 200,
    sizesAvailable: ['46'],
    updatedAt: 'agora',
    inStock: true,
  };
}

function makeFirestoreProduct(): Product {
  return {
    id: 'firestore-product',
    slug: 'lost-boardshort-real',
    brand: 'Lost',
    name: 'Boardshort modelo real',
    category: 'boardshort',
    universe: 'surf',
    imageUrl: 'https://images.example/firestore.webp',
    description: 'Produto administrativo',
    sku: '7908607742718',
    gtin13: '7908607742718',
    offers: [makeOffer('firestore-offer', 'Loja B')],
    priceHistory: [],
  };
}

test('faz uma leitura externa e reutiliza o resultado para mesclar em memória', async () => {
  const originalFetch = globalThis.fetch;
  let fetchCount = 0;
  globalThis.fetch = async () => {
    fetchCount += 1;
    return new Response(
      JSON.stringify([
        {
          id: 'external-product',
          slug: 'lost-boardshort-real',
          brand: 'Lost',
          name: 'Boardshort modelo real',
          category: 'boardshort',
          universe: 'surf',
          imageUrl: 'https://images.example/external.webp',
          description: 'Produto externo',
          sku: '7908607742718',
          gtin13: '7908607742718',
          offers: [makeOffer('external-offer', 'Loja A')],
          priceHistory: [],
        },
      ]),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  try {
    const external = await fetchExternalCatalog({ endpoint: '/catalog.json' });
    const merged = mergeCatalogSources(external, [makeFirestoreProduct()]);

    assert.equal(fetchCount, 1);
    assert.equal(merged.length, 1);
    assert.deepEqual(
      merged[0].offers.map((offer) => offer.storeName).sort(),
      ['Loja A', 'Loja B'],
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
