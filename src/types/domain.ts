import type { Timestamp } from 'firebase/firestore';

export type ConfidenceStatus = 'confirmed' | 'partial' | 'unconfirmed';
export type AvailabilityStatus = 'in_stock' | 'out_of_stock' | 'preorder' | 'unknown';
export type CurrencyCode = 'BRL' | 'USD' | 'EUR';
export type BrandStatus = 'active' | 'inactive';
export type ProductStatus = 'active' | 'draft' | 'archived';
export type VariantStatus = 'active' | 'discontinued';
export type StoreType = 'official_brand' | 'authorized_retailer' | 'multibrand' | 'marketplace';
export type StoreStatus = 'active' | 'paused' | 'inactive';
export type DataSourceType = 'open_api' | 'authorized_feed' | 'structured_data' | 'manual_entry';
export type DataSourceStatus = 'active' | 'paused' | 'planned';
export type EvidenceType =
  | 'gtin_ean'
  | 'mpn'
  | 'brand_internal_ref'
  | 'store_sku_verified'
  | 'manual_audit';
export type EvidenceResult = 'match' | 'mismatch' | 'inconclusive';

export interface Brand {
  id: string;
  name: string;
  slug: string;
  country?: string;
  officialWebsite?: string;
  description?: string;
  status: BrandStatus;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  parentId?: string;
  description?: string;
  sortOrder: number;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Product {
  id: string;
  brandId: string;
  categoryId: string;
  name: string;
  slug: string;
  brandInternalRef?: string;
  mpn?: string;
  modelLine?: string;
  season?: string;
  description?: string;
  authorizedImageUrl?: string;
  imageSourceNote?: string;
  status: ProductStatus;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Variant {
  id: string;
  productId: string;
  brandId: string;
  size: string;
  color: string;
  printName?: string;
  sku?: string;
  mpn?: string;
  gtinEan?: string;
  brandInternalRef?: string;
  fitNote?: string;
  status: VariantStatus;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Store {
  id: string;
  name: string;
  slug: string;
  domain: string;
  officialUrl?: string;
  storeType: StoreType;
  country?: string;
  dataPolicyNote?: string;
  status: StoreStatus;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface DataSource {
  id: string;
  name: string;
  connectorKey: string;
  sourceType: DataSourceType;
  allowedBaseUrl?: string;
  licenseNote?: string;
  syncFrequency?: string;
  status: DataSourceStatus;
  lastSyncAt?: Timestamp | null;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Offer {
  id: string;
  productId: string;
  variantId?: string;
  storeId: string;
  sourceId: string;
  storeSku?: string;
  listingTitle: string;
  offerUrl: string;
  priceCents: number;
  currency: CurrencyCode;
  availability: AvailabilityStatus;
  confidenceStatus: ConfidenceStatus;
  confidenceNote?: string;
  lastCheckedAt?: Timestamp | null;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PriceHistoryEntry {
  id: string;
  offerId: string;
  sourceId: string;
  priceCents: number;
  currency: CurrencyCode;
  recordedAt?: Timestamp | null;
  createdBy: string;
  createdAt?: Timestamp | null;
}

export interface AvailabilityHistoryEntry {
  id: string;
  offerId: string;
  sourceId: string;
  availability: AvailabilityStatus;
  recordedAt?: Timestamp | null;
  createdBy: string;
  createdAt?: Timestamp | null;
}

export interface MatchEvidence {
  id: string;
  offerId: string;
  variantId: string;
  sourceId: string;
  evidenceType: EvidenceType;
  sourceValue: string;
  expectedValue: string;
  result: EvidenceResult;
  auditorNote?: string;
  auditedAt?: Timestamp | null;
  createdBy: string;
  createdAt?: Timestamp | null;
}

export interface CatalogSnapshot {
  brands: Brand[];
  categories: Category[];
  products: Product[];
  variants: Variant[];
  stores: Store[];
  dataSources: DataSource[];
  offers: Offer[];
  priceHistory: PriceHistoryEntry[];
  availabilityHistory: AvailabilityHistoryEntry[];
  matchEvidences: MatchEvidence[];
}

export interface SearchFilters {
  query: string;
  brandId: string;
  categoryId: string;
  size: string;
  color: string;
  minPrice: string;
  maxPrice: string;
  onlyConfirmed: boolean;
  availability: '' | AvailabilityStatus;
}

export type AppRoute =
  | { page: 'home' }
  | { page: 'results' }
  | { page: 'product'; productId: string }
  | { page: 'compare'; variantId?: string }
  | { page: 'admin'; tab?: AdminTab };

export type AdminTab =
  | 'brands'
  | 'categories'
  | 'products'
  | 'variants'
  | 'stores'
  | 'sources'
  | 'offers'
  | 'evidences';
