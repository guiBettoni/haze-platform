import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyTaxonomy, sortSizes } from '../src/lib/taxonomy';
import { normalizeSizeToken } from '../src/services/catalogService';
import { SUBCATEGORY_LABELS } from '../src/types';

test('prioriza bermudas e shorts antes de termos ambíguos de calças', () => {
  for (const title of [
    'Bermuda Walk Chino',
    'Boardshort Cargo',
    'Cargo Short Sarja',
    'Walk Chino',
    'Short Surf',
  ]) {
    assert.deepEqual(classifyTaxonomy(title), {
      department: 'vestuario',
      subcategory: 'bermudas',
    }, title);
  }
});

test('classifica calça, jeans, chino e jogger como calças quando não há termo de bermuda/short', () => {
  for (const title of ['Calça Jeans', 'Jeans Chino', 'Calça Chino', 'Cargo Jogger']) {
    assert.deepEqual(classifyTaxonomy(title), {
      department: 'vestuario',
      subcategory: 'calcas',
    }, title);
  }
});

test('classifica peças técnicas de surf em Surf & Skate', () => {
  for (const [title, subcategory] of [
    ['Long John', 'neoprene-wetsuits'],
    ['Wetsuit Neoprene', 'neoprene-wetsuits'],
    ['Lycra Surf', 'neoprene-wetsuits'],
    ['Leash Surf', 'equipamentos'],
    ['Deck Surf', 'equipamentos'],
    ['Quilha de Surf', 'equipamentos'],
    ['Parafina Surf', 'equipamentos'],
    ['Capa de Prancha', 'equipamentos'],
  ] as const) {
    assert.deepEqual(classifyTaxonomy(title), {
      department: 'surf-skate',
      subcategory,
    }, title);
  }
  assert.equal(SUBCATEGORY_LABELS['neoprene-wetsuits'], 'Wetsuits');
  assert.equal(SUBCATEGORY_LABELS.equipamentos, 'Equipamentos');
});

test('normaliza rótulos sem limitar tamanhos reais a uma lista fixa', () => {
  assert.equal(normalizeSizeToken('Tam 32'), '32');
  assert.equal(normalizeSizeToken('52 - Preto'), '52');
  assert.equal(normalizeSizeToken('2XL'), '2XL');
  assert.equal(normalizeSizeToken('3XL'), '3XL');
  assert.equal(normalizeSizeToken('G - Único'), 'G');
  assert.deepEqual(sortSizes(['52', '3XL', '32', '2XL', '46']), [
    '32',
    '46',
    '52',
    '2XL',
    '3XL',
  ]);
});
