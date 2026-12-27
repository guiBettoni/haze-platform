import {
  DEPARTMENT_ORDER,
  DEPARTMENT_SUBCATEGORIES,
  type Category,
  type Department,
  type Product,
  type ProductGender,
  type SizeGroup,
  type SizeSelection,
  type Subcategory,
} from '../types';

export interface ProductTaxonomy {
  department: Department;
  subcategory: Subcategory;
}

export const VALID_DEPARTMENTS = new Set<Department>(DEPARTMENT_ORDER);
export const VALID_SUBCATEGORIES = new Set<Subcategory>(
  DEPARTMENT_ORDER.flatMap((dept) => DEPARTMENT_SUBCATEGORIES[dept]),
);

function normalizeText(value: string | undefined): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const CANONICAL_BRANDS = new Map<string, string>([
  ['element', 'Element'],
  ['hangloose', 'Hang Loose'],
  ['hurley', 'Hurley'],
  ['lost', 'Lost'],
  ['mcd', 'MCD'],
  ['okdok', 'Okdok'],
  ['oakley', 'Oakley'],
  ['quiksilver', 'Quiksilver'],
  ['ripcurl', 'Rip Curl'],
  ['rvca', 'RVCA'],
  ['starter', 'Starter'],
  ['volcom', 'Volcom'],
]);

/** Normaliza a grafia da marca na camada de dados sem alterar sua identidade. */
export function normalizeBrandName(brand: string): string {
  const cleaned = brand.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';

  const key = normalizeText(cleaned).replace(/[^a-z0-9]/g, '');
  const knownBrand = CANONICAL_BRANDS.get(key);
  if (knownBrand) return knownBrand;

  return cleaned
    .split(' ')
    .map((word) => {
      if (/^[A-Z0-9]{2,3}$/.test(word)) return word;
      return word.charAt(0).toLocaleUpperCase('pt-BR') + word.slice(1).toLocaleLowerCase('pt-BR');
    })
    .join(' ');
}

/** Classifica gênero só quando aparece no nome ou em uma peça inequivocamente marcada. */
export function classifyProductGender(name: string, description = ''): ProductGender | undefined {
  const text = normalizeText(`${name} ${description}`);
  if (/\b(feminino|feminina|feminine|women|woman|ladies)\b/.test(text)) return 'feminino';
  if (/\b(masculino|masculina|masculine|men|man)\b/.test(text)) return 'masculino';
  if (/\b(unissex|unisex)\b/.test(text)) return 'unissex';
  if (/\b(vestido|dress|biquini|bikini|maio|saia)\b/.test(text)) return 'feminino';
  if (/\b(cueca|sunga)\b/.test(text)) return 'masculino';
  return undefined;
}

/**
 * Classifica deterministicamente um produto real em 2 níveis (`department` -> `subcategory`)
 * a partir exclusivamente do título, categoria original e URL real.
 * Não usa inferência probabilística nem cria categorias fictícias.
 */
export function classifyTaxonomy(
  name: string,
  rawCategory = '',
  storeUrl = '',
): ProductTaxonomy {
  const t = normalizeText(name);
  const ctx = normalizeText(`${name} ${rawCategory} ${storeUrl}`);
  const gender = classifyProductGender(name);
  if (gender === 'feminino') return { department: 'vestuario', subcategory: 'shorts-feminino' };
  if (gender === 'masculino') return { department: 'vestuario', subcategory: 'masculino' };

  // 1. Surf & Skate — itens técnicos e equipamentos verificados antes de termos genéricos
  if (
    /\b(wetsuit|long ?johns?|short ?johns?|neoprene|lycra|rash ?guard|botinha.*mm|boot.*mm|flash bomb)\b/.test(
      t,
    )
  ) {
    return { department: 'surf-skate', subcategory: 'neoprene-wetsuits' };
  }
  if (
    /\b(change mat|saco impermeavel|leash|strep|deck|parafina|quilhas?|capa de prancha|prancha|truck|rodas?|rolamento|lixa)\b/.test(
      t,
    ) ||
    (/\bshape\b/.test(t) &&
      !/\b(chinelo|slide|sandalia|camiseta|t-?shirt|bermuda|short|moletom|bon[e]?|calca)\b/.test(
        t,
      ))
  ) {
    return { department: 'surf-skate', subcategory: 'equipamentos' };
  }

  // 2. Calçados
  if (/\b(chinelo|sandalia|papete|slide|flip ?flop|birken|flop)\b/.test(t)) {
    return { department: 'calcados', subcategory: 'chinelos' };
  }
  if (/\b(tenis|sneaker|skate shoe)\b/.test(t) || /\bshoes\b/.test(t)) {
    return { department: 'calcados', subcategory: 'tenis' };
  }

  // 3. Acessórios
  if (/\b(gorro|touca|beanie|knit cap)\b/.test(t)) {
    return { department: 'acessorios', subcategory: 'toucas' };
  }
  if (
    /(?:bone|dad ?cap|snapback|trucker|bucket|chapeu|fitao|flexfit|aba reta|aba curva|bandana|5 pannel|5 panel)/.test(
      t,
    )
  ) {
    return { department: 'acessorios', subcategory: 'bones' };
  }
  if (
    /\b(mochila|bolsa|bag|shoulder|pochete|necessaire|mala|sacola|ecobag|tote|estojo)\b/.test(
      t,
    )
  ) {
    return { department: 'acessorios', subcategory: 'mochilas-bolsas' };
  }
  if (/\b(oculos|eyewear|sunglass|relogio|watch)\b/.test(t)) {
    return { department: 'acessorios', subcategory: 'oculos-relogios' };
  }
  if (
    /\b(carteira|wallet|meias?|socks?|cinto|belt|chaveiro|porta ?cartao|cueca|sunga|baralho|caneca)\b/.test(
      t,
    )
  ) {
    return { department: 'acessorios', subcategory: 'carteiras-meias' };
  }

  // 4. Vestuário
  if (
    /\b(jaqueta|jacket|corta ?vento|windbreaker|puffer|parka|anorak|bomber|sobretudo|casaco|colete)\b/.test(
      t,
    )
  ) {
    return { department: 'vestuario', subcategory: 'jaquetas' };
  }
  if (
    /\b(vestido|dress|biquini|bikini|maio|saia|cropped|macaquinho|macacao|legging|top)\b/.test(t) ||
    /\bshorts?\s+feminino\b/.test(t)
  ) {
    return { department: 'vestuario', subcategory: 'shorts-feminino' };
  }
  if (
    /\b(boardshorts?|boarshorts?|boardwalk|walk(?:shorts?| sarja)?|lazyshorts?|comfort lazy|jort|bermuda|cargo short|shorts?)\b/.test(
      t,
    )
  ) {
    return { department: 'vestuario', subcategory: 'bermudas' };
  }
  if (/\b(calca|pants?|jeans|denim|jogger|cargo|chino)\b/.test(t)) {
    return { department: 'vestuario', subcategory: 'calcas' };
  }
  // A model/garment name takes precedence over fabric or lining terms like "fleece" or "moletom".
  if (
    /\b(moletom|moleton|hoodie|crewneck|blusao|sueter|sweater|tricot?|cardigan|careca|canguru|blusa de frio)\b/.test(
      t,
    )
  ) {
    return { department: 'vestuario', subcategory: 'moletons' };
  }
  if (
    /\b(camisetas?|t-?shirt|tee|regata|tank|polo|camisa|undershirt|box fit|manga longa|oversized|henley|kit branding)\b/.test(
      t,
    )
  ) {
    return { department: 'vestuario', subcategory: 'camisetas' };
  }

  // Fallback pela categoria original da loja
  if (ctx.includes('boardshort')) {
    return { department: 'vestuario', subcategory: 'bermudas' };
  }
  if (ctx.includes('moletom')) {
    return { department: 'vestuario', subcategory: 'moletons' };
  }
  if (ctx.includes('calca')) {
    return { department: 'vestuario', subcategory: 'calcas' };
  }
  if (ctx.includes('tenis')) {
    return { department: 'calcados', subcategory: 'tenis' };
  }
  if (ctx.includes('acessor')) {
    return { department: 'acessorios', subcategory: 'bones' };
  }
  return { department: 'vestuario', subcategory: 'camisetas' };
}

export function mapSubcategoryToLegacyCategory(subcategory: Subcategory): Category {
  switch (subcategory) {
    case 'bermudas':
      return 'boardshort';
    case 'jaquetas':
    case 'moletons':
      return 'moletom';
    case 'calcas':
      return 'calca';
    case 'tenis':
    case 'chinelos':
      return 'tenis';
    case 'bones':
    case 'toucas':
    case 'mochilas-bolsas':
    case 'carteiras-meias':
    case 'oculos-relogios':
    case 'neoprene-wetsuits':
    case 'equipamentos':
      return 'acessorios';
    case 'camisetas':
    case 'shorts-feminino':
    default:
      return 'camiseta';
  }
}

export function getDepartmentForSubcategory(subcategory: Subcategory): Department {
  for (const dept of DEPARTMENT_ORDER) {
    if (DEPARTMENT_SUBCATEGORIES[dept].includes(subcategory)) {
      return dept;
    }
  }
  return 'vestuario';
}

export function getProductTaxonomy(product: Product): ProductTaxonomy {
  if (
    product.department &&
    product.subcategory &&
    VALID_DEPARTMENTS.has(product.department) &&
    VALID_SUBCATEGORIES.has(product.subcategory) &&
    DEPARTMENT_SUBCATEGORIES[product.department].includes(product.subcategory)
  ) {
    // Older catalog rows may have been classified as "moletons" from fleece/material wording.
    // Re-check only those rows when the title clearly identifies shorts, bermuda, or pants.
    if (product.subcategory === 'moletons') {
      const titleTaxonomy = classifyTaxonomy(product.name);
      if (titleTaxonomy.subcategory === 'bermudas' || titleTaxonomy.subcategory === 'calcas' || titleTaxonomy.subcategory === 'shorts-feminino') {
        return titleTaxonomy;
      }
    }
    return {
      department: product.department,
      subcategory: product.subcategory,
    };
  }
  return classifyTaxonomy(
    product.name,
    product.category,
    product.offers[0]?.storeUrl ?? '',
  );
}

/** Identifica o grupo corporal pelo tipo de produto, sem alterar os tamanhos da oferta. */
export function getProductSizeGroup(product: Product): SizeGroup | null {
  const taxonomy = getProductTaxonomy(product);
  if (taxonomy.department === 'calcados') return 'footwear';

  switch (taxonomy.subcategory) {
    case 'bermudas':
    case 'calcas':
      return 'bottom';
    case 'camisetas':
    case 'jaquetas':
    case 'moletons':
    case 'neoprene-wetsuits':
      return 'top';
    case 'shorts-feminino': {
      const name = normalizeText(product.name);
      if (/\b(shorts?|bermuda|calca|legging|saia|skirt|pants?)\b/.test(name)) return 'bottom';
      if (/\b(top|cropped|vestido|dress|biquini|bikini|maio|macaquinho|macacao)\b/.test(name)) return 'top';
      return null;
    }
    case 'masculino': {
      const name = normalizeText(product.name);
      if (/\b(shorts?|bermuda|calca|legging|saia|skirt|pants?|jogger|jeans|chino)\b/.test(name)) return 'bottom';
      if (/\b(camiseta|shirt|tee|top|jaqueta|moletom|hoodie|regata|polo)\b/.test(name)) return 'top';
      return null;
    }
    default:
      return null;
  }
}

export function getSelectedSizesForProduct(product: Product, selection: SizeSelection): string[] {
  const group = getProductSizeGroup(product);
  return group ? selection[group] : [];
}

export function sortSizes(sizes: Iterable<string>): string[] {
  const alphaOrder: Record<string, number> = {
    PP: 0,
    P: 1,
    M: 2,
    G: 3,
    GG: 4,
    XG: 5,
    U: 6,
  };

  return Array.from(sizes).sort((a, b) => {
    const na = a.trim().toUpperCase();
    const nb = b.trim().toUpperCase();
    const aNumeric = /^\d+(?:[.,]\d+)?$/.test(na);
    const bNumeric = /^\d+(?:[.,]\d+)?$/.test(nb);
    if (aNumeric && bNumeric) return Number(na.replace(',', '.')) - Number(nb.replace(',', '.'));
    if (aNumeric) return -1;
    if (bNumeric) return 1;
    const alphaDiff = (alphaOrder[na] ?? 7) - (alphaOrder[nb] ?? 7);
    if (alphaDiff !== 0) return alphaDiff;
    return na.localeCompare(nb, 'pt-BR', { numeric: true, sensitivity: 'base' });
  });
}

export function getAvailableSizesForProducts(products: Product[]): string[] {
  const unique = new Set<string>();
  for (const product of products) {
    for (const offer of product.offers) {
      if (!offer.inStock) continue;
      for (const size of offer.sizesAvailable) {
        const cleaned = size.trim().toUpperCase();
        if (cleaned) unique.add(cleaned);
      }
    }
  }
  return sortSizes(unique);
}

export function formatBrandDisplay(brand: string): string {
  return normalizeBrandName(brand);
}

/**
 * Normaliza apenas capitalização de nomes em CAIXA ALTA para leitura editorial,
 * preservando siglas reais (MCD, UV, GG, RVCA).
 */
export function formatProductDisplayTitle(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '';
  const letters = trimmed.replace(/[^a-zA-ZÀ-ÿ]/g, '');
  const isAllCaps = letters.length > 4 && letters === letters.toUpperCase();
  const keepUpper = new Set(['MCD', 'RVCA', 'UV', 'HD', 'PP', 'GG', 'XG', 'XGG', 'E6', 'E7', 'ST', 'ZIP']);

  if (!isAllCaps) return trimmed;
  return trimmed
    .split(/\s+/)
    .map((word) => {
      const upper = word.toUpperCase();
      if (keepUpper.has(upper)) return upper;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

export function isMeaningfulDescription(name: string, description: string): boolean {
  const desc = description.trim();
  if (!desc) return false;
  const nDesc = normalizeText(desc).replace(/[^a-z0-9]+/g, ' ').trim();
  const nName = normalizeText(name).replace(/[^a-z0-9]+/g, ' ').trim();
  if (!nDesc || nDesc === nName) return false;
  if (nDesc.includes('ficha tecnica em atualizacao')) return false;
  if (nDesc.startsWith(nName) && nDesc.length - nName.length < 18) return false;
  return true;
}
