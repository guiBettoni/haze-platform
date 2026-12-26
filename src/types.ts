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
  | 'tenis'
  | 'chinelos'
  | 'bones'
  | 'mochilas-bolsas'
  | 'carteiras-meias'
  | 'oculos-relogios'
  | 'neoprene-wetsuits'
  | 'equipamentos';

export type Universe = 'skate' | 'surf' | 'stoner-vintage';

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
  ],
  calcados: ['tenis', 'chinelos'],
  acessorios: [
    'bones',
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
  'shorts-feminino': 'Shorts e Feminino',
  tenis: 'Tênis',
  chinelos: 'Chinelos',
  bones: 'Bonés',
  'mochilas-bolsas': 'Mochilas e Bolsas',
  'carteiras-meias': 'Carteiras e Meias',
  'oculos-relogios': 'Óculos e Relógios',
  'neoprene-wetsuits': 'Neoprene e Wetsuits',
  equipamentos: 'Equipamentos',
};

export const UNIVERSE_LABELS: Record<Universe, string> = {
  skate: 'Skate, Rua e Asfalto',
  surf: 'Surfwear e Costa',
  'stoner-vintage': 'Marcas Independentes',
};
