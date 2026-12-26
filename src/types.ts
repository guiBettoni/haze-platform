export type Category =
  | 'camiseta'
  | 'boardshort'
  | 'moletom'
  | 'calca'
  | 'acessorios'
  | 'tenis';

export type Department =
  | 'vestuario'
  | 'calcados'
  | 'acessorios'
  | 'surf-skate';

export type Subcategory =
  | 'bermudas'
  | 'camisetas'
  | 'jaquetas'
  | 'moletons'
  | 'calcas'
  | 'shorts-feminino'
  | 'masculino'
  | 'tenis'
  | 'chinelos'
  | 'bones'
  | 'toucas'
  | 'mochilas-bolsas'
  | 'carteiras-meias'
  | 'oculos-relogios'
  | 'neoprene-wetsuits'
  | 'equipamentos';

export type Universe = 'skate' | 'surf' | 'stoner-vintage';

export type SizeGroup = 'top' | 'bottom' | 'footwear';
export type ProductGender = 'masculino' | 'feminino' | 'unissex';

export type SizeSelection = Record<SizeGroup, string[]>;

export const SIZE_GROUP_ORDER: SizeGroup[] = ['top', 'bottom', 'footwear'];

export const SIZE_GROUP_LABELS: Record<SizeGroup, string> = {
  top: 'Parte de cima',
  bottom: 'Parte de baixo',
  footwear: 'Calçado',
};

export interface StoreOffer {
  id: string;
  storeName: string;
  storeUrl: string;
  price: number;
  originalPrice?: number;
  pixPrice?: number;
  pixDiscount?: boolean;
  sizesAvailable: string[];
  updatedAt: string; // ex: "há 2h"
  inStock: boolean;
}

export interface PricePoint {
  date: string; // ex: "Out", "Nov", "Dez"
  price: number;
}

export interface Product {
  id: string;
  slug: string;
  brand: string;
  name: string;
  category: Category;
  department?: Department;
  subcategory?: Subcategory;
  /** Gender only when the source title/category makes it explicit. */
  gender?: ProductGender;
  universe: Universe;
  imageUrl: string;
  description: string; // curta e direta: tecido, gramatura, caimento
  badge?: string;
  sku?: string;
  gtin13?: string;
  lowestPrice?: number;
  discountPercent?: number;
  lastVerifiedAt?: string; // ISO timestamp da última coleta
  offers: StoreOffer[];
  priceHistory: PricePoint[];
}

/** Stable identity for a store in the v2 public catalog. */
export type StoreIdentityV2 =
  | { kind: 'store_id'; value: string }
  | { kind: 'domain'; value: string }
  | { kind: 'unresolved'; storeName: string };

export type AvailabilityV2 = 'in_stock' | 'out_of_stock' | 'preorder' | 'unknown';

/**
 * A product variant has only attributes that identify the variant. Price and
 * availability remain properties of offers, which are scoped to a store.
 */
export interface ProductVariantV2 {
  id: string;
  productId: string;
  size?: string;
  color?: string;
  sku?: string;
  gtin13?: string;
  identityConfidence: 'verified' | 'partial';
}

export interface CatalogPriceV2 {
  amount: number;
  currency: 'BRL';
  confidence: 'unverified_legacy';
}

export interface CatalogOfferV2 {
  id: string;
  store: StoreIdentityV2;
  storeName: string;
  storeUrl: string;
  /** Absent when the legacy record has no explicit, verified variant link. */
  variantId?: string;
  price: CatalogPriceV2 | null;
  originalPrice?: CatalogPriceV2;
  pixPrice?: CatalogPriceV2;
  availability: AvailabilityV2;
  availabilityConfidence: 'legacy_boolean_ambiguous';
  /** Legacy sizes are retained as observations, not attributed to a variant. */
  sizeObservation?: {
    values: string[];
    relationship: 'unlinked_legacy';
    confidence: 'partial';
  };
  updatedAt: string;
  /** Exact v1 payload retained so migration does not silently discard fields. */
  legacyOffer: StoreOffer;
}

export interface CatalogProductV2 extends Omit<Product, 'offers'> {
  schemaVersion: 2;
  variants: ProductVariantV2[];
  offers: CatalogOfferV2[];
}

export type QuickFilterKey =
  | 'all'
  | 'boardshort'
  | 'camiseta'
  | 'moletom'
  | 'calca'
  | 'acessorios'
  | 'tenis';

export const CATEGORY_LABELS: Record<Category, string> = {
  camiseta: 'Camiseta',
  boardshort: 'Boardshort',
  moletom: 'Moletom',
  calca: 'Calça',
  acessorios: 'Acessórios',
  tenis: 'Tênis',
};

export const DEPARTMENT_ORDER: Department[] = [
  'vestuario',
  'calcados',
  'acessorios',
  'surf-skate',
];

export const DEPARTMENT_LABELS: Record<Department, string> = {
  vestuario: 'Vestuário',
  calcados: 'Calçados',
  acessorios: 'Acessórios',
  'surf-skate': 'Surf & Skate',
};

export const DEPARTMENT_SUBCATEGORIES: Record<Department, Subcategory[]> = {
  vestuario: [
    'camisetas',
    'bermudas',
    'calcas',
    'moletons',
    'jaquetas',
    'shorts-feminino',
    'masculino',
  ],
  calcados: ['tenis', 'chinelos'],
  acessorios: [
    'bones',
    'toucas',
    'mochilas-bolsas',
    'carteiras-meias',
    'oculos-relogios',
  ],
  'surf-skate': ['neoprene-wetsuits', 'equipamentos'],
};

export const SUBCATEGORY_LABELS: Record<Subcategory, string> = {
  bermudas: 'Bermudas',
  camisetas: 'Camisetas',
  jaquetas: 'Jaquetas',
  moletons: 'Moletons',
  calcas: 'Calças',
  'shorts-feminino': 'Feminino',
  masculino: 'Masculino',
  tenis: 'Tênis',
  chinelos: 'Chinelos',
  bones: 'Bonés',
  toucas: 'Gorros e toucas',
  'mochilas-bolsas': 'Mochilas e Bolsas',
  'carteiras-meias': 'Carteiras e Meias',
  'oculos-relogios': 'Óculos e Relógios',
  'neoprene-wetsuits': 'Wetsuits',
  equipamentos: 'Equipamentos',
};

export const UNIVERSE_LABELS: Record<Universe, string> = {
  skate: 'Skate, Rua e Asfalto',
  surf: 'Surfwear e Costa',
  'stoner-vintage': 'Marcas Independentes',
};
