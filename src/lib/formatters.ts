import type { Timestamp } from 'firebase/firestore';
import type {
  AvailabilityStatus,
  ConfidenceStatus,
  CurrencyCode,
  DataSourceType,
  EvidenceResult,
  EvidenceType,
  StoreType,
} from '../types/domain';

export function formatPrice(priceCents: number, currency: CurrencyCode = 'BRL'): string {
  const value = priceCents / 100;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(value);
}

export function formatTimestamp(value?: Timestamp | null): string {
  if (!value || typeof value.toDate !== 'function') {
    return 'Não informado';
  }
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(value.toDate());
}

export function formatDateShort(value?: Timestamp | null): string {
  if (!value || typeof value.toDate !== 'function') {
    return '—';
  }
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  }).format(value.toDate());
}

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const CONFIDENCE_LABELS: Record<ConfidenceStatus, string> = {
  confirmed: 'Confirmado',
  partial: 'Parcialmente confirmado',
  unconfirmed: 'Não confirmado',
};

export const CONFIDENCE_TEXT_COLOR: Record<ConfidenceStatus, string> = {
  confirmed: 'text-[#146343]',
  partial: 'text-[#945208]',
  unconfirmed: 'text-[#636973]',
};

export const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  in_stock: 'Em estoque',
  out_of_stock: 'Sem estoque',
  preorder: 'Pré-venda',
  unknown: 'Indefinido',
};

export const STORE_TYPE_LABELS: Record<StoreType, string> = {
  official_brand: 'Loja oficial da marca',
  authorized_retailer: 'Revendedor autorizado',
  multibrand: 'Loja multimarca',
  marketplace: 'Marketplace',
};

export const SOURCE_TYPE_LABELS: Record<DataSourceType, string> = {
  open_api: 'API aberta',
  authorized_feed: 'Feed autorizado',
  structured_data: 'Dados estruturados',
  manual_entry: 'Cadastro manual auditado',
};

export const EVIDENCE_TYPE_LABELS: Record<EvidenceType, string> = {
  gtin_ean: 'GTIN / EAN',
  mpn: 'MPN (Fabricante)',
  brand_internal_ref: 'Referência interna da marca',
  store_sku_verified: 'SKU da loja verificado',
  manual_audit: 'Auditoria manual documentada',
};

export const EVIDENCE_RESULT_LABELS: Record<EvidenceResult, string> = {
  match: 'Correspondência exata',
  mismatch: 'Divergente',
  inconclusive: 'Inconclusivo',
};
