import { isSafeHttpUrl } from '../lib/formatters';
import type { AvailabilityStatus, CurrencyCode } from '../types/domain';
import type { ConnectorDescriptor, DataSourceConnector, RawSourceOfferRecord } from './types';

function matchesAllowedOrigin(url: string, allowedBaseUrl?: string): boolean {
  if (!isSafeHttpUrl(url)) return false;
  if (!allowedBaseUrl || !isSafeHttpUrl(allowedBaseUrl)) return true;
  try {
    const target = new URL(url);
    const allowed = new URL(allowedBaseUrl);
    return target.origin === allowed.origin && target.pathname.startsWith(allowed.pathname);
  } catch {
    return false;
  }
}

function normalizeAvailability(raw?: string): AvailabilityStatus {
  if (!raw) return 'unknown';
  const v = raw.toLowerCase();
  if (v.includes('instock') || v === 'in_stock' || v === 'disponivel') return 'in_stock';
  if (v.includes('outofstock') || v === 'out_of_stock' || v === 'indisponivel') return 'out_of_stock';
  if (v.includes('preorder') || v === 'pre_order') return 'preorder';
  return 'unknown';
}

function normalizeCurrency(raw?: string): CurrencyCode {
  const v = (raw || 'BRL').toUpperCase();
  if (v === 'USD') return 'USD';
  if (v === 'EUR') return 'EUR';
  return 'BRL';
}

export const structuredJsonLdConnector: DataSourceConnector = {
  descriptor: {
    key: 'schema_org_jsonld',
    displayName: 'Dados Estruturados (Schema.org Product/Offer)',
    sourceType: 'structured_data',
    requiresAuthorization: true,
    supportedIdentifiers: ['gtin_ean', 'mpn', 'store_sku'],
    policySummary:
      'Lê exclusivamente blocos JSON-LD permitidos pela política pública da loja, preservando URL de origem e timestamp.',
  },
  validateSourceUrl: matchesAllowedOrigin,
  parsePayload(raw: unknown): RawSourceOfferRecord[] {
    if (!raw || typeof raw !== 'object') return [];
    const items = Array.isArray(raw) ? raw : [raw];
    const records: RawSourceOfferRecord[] = [];
    const nowIso = new Date().toISOString();

    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const offers = obj.offers as Record<string, unknown> | undefined;
      const sourceUrl = typeof offers?.url === 'string' ? offers.url : '';
      if (!isSafeHttpUrl(sourceUrl)) continue;
      const rawPrice = Number(offers?.price);
      if (!Number.isFinite(rawPrice) || rawPrice < 0) continue;

      let domain = '';
      try {
        domain = new URL(sourceUrl).hostname;
      } catch {
        continue;
      }

      records.push({
        externalId: String(obj.sku || obj.gtin13 || obj.mpn || sourceUrl).slice(0, 120),
        connectorKey: 'schema_org_jsonld',
        sourceUrl,
        listingTitle: String(obj.name || 'Item sem título').slice(0, 200),
        storeDomain: domain,
        storeSku: typeof obj.sku === 'string' ? obj.sku.slice(0, 100) : undefined,
        gtinEan:
          typeof obj.gtin13 === 'string'
            ? obj.gtin13.slice(0, 20)
            : typeof obj.gtin === 'string'
              ? obj.gtin.slice(0, 20)
              : undefined,
        mpn: typeof obj.mpn === 'string' ? obj.mpn.slice(0, 100) : undefined,
        color: typeof obj.color === 'string' ? obj.color.slice(0, 60) : undefined,
        size: typeof obj.size === 'string' ? obj.size.slice(0, 40) : undefined,
        priceCents: Math.round(rawPrice * 100),
        currency: normalizeCurrency(typeof offers?.priceCurrency === 'string' ? offers.priceCurrency : undefined),
        availability: normalizeAvailability(typeof offers?.availability === 'string' ? offers.availability : undefined),
        fetchedAtIso: nowIso,
      });
    }

    return records;
  },
};

export const authorizedFeedConnector: DataSourceConnector = {
  descriptor: {
    key: 'authorized_product_feed',
    displayName: 'Feed Autorizado (JSON/Catálogo Parceiro)',
    sourceType: 'authorized_feed',
    requiresAuthorization: true,
    supportedIdentifiers: ['gtin_ean', 'mpn', 'brand_internal_ref', 'store_sku'],
    policySummary:
      'Consome feeds oficiais disponibilizados por marcas ou varejistas credenciados mediante autorização expressa.',
  },
  validateSourceUrl: matchesAllowedOrigin,
  parsePayload(raw: unknown): RawSourceOfferRecord[] {
    if (!Array.isArray(raw)) return [];
    const nowIso = new Date().toISOString();
    const records: RawSourceOfferRecord[] = [];
    for (const entry of raw) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      const sourceUrl = String(obj.url || '');
      const rawPrice = Number(obj.priceCents ?? Number(obj.price) * 100);
      if (!isSafeHttpUrl(sourceUrl) || !Number.isFinite(rawPrice) || rawPrice < 0) continue;
      let domain = '';
      try {
        domain = new URL(sourceUrl).hostname;
      } catch {
        continue;
      }
      records.push({
        externalId: String(obj.externalId || obj.sku || sourceUrl).slice(0, 120),
        connectorKey: 'authorized_product_feed',
        sourceUrl,
        listingTitle: String(obj.title || 'Oferta de feed').slice(0, 200),
        storeDomain: domain,
        storeSku: typeof obj.storeSku === 'string' ? obj.storeSku.slice(0, 100) : undefined,
        gtinEan: typeof obj.gtinEan === 'string' ? obj.gtinEan.slice(0, 20) : undefined,
        mpn: typeof obj.mpn === 'string' ? obj.mpn.slice(0, 100) : undefined,
        brandInternalRef:
          typeof obj.brandInternalRef === 'string' ? obj.brandInternalRef.slice(0, 100) : undefined,
        size: typeof obj.size === 'string' ? obj.size.slice(0, 40) : undefined,
        color: typeof obj.color === 'string' ? obj.color.slice(0, 60) : undefined,
        printName: typeof obj.printName === 'string' ? obj.printName.slice(0, 100) : undefined,
        priceCents: Math.round(rawPrice),
        currency: normalizeCurrency(typeof obj.currency === 'string' ? obj.currency : undefined),
        availability: normalizeAvailability(typeof obj.availability === 'string' ? obj.availability : undefined),
        fetchedAtIso: typeof obj.fetchedAtIso === 'string' ? obj.fetchedAtIso : nowIso,
      });
    }
    return records;
  },
};

export const manualAuditConnector: DataSourceConnector = {
  descriptor: {
    key: 'manual_audit_entry',
    displayName: 'Cadastro Manual Auditado',
    sourceType: 'manual_entry',
    requiresAuthorization: true,
    supportedIdentifiers: ['gtin_ean', 'mpn', 'brand_internal_ref', 'store_sku'],
    policySummary:
      'Entrada controlada feita por administrador verificado com registro obrigatório da origem e data de conferência.',
  },
  validateSourceUrl: matchesAllowedOrigin,
  parsePayload: () => [],
};

export const CONNECTOR_REGISTRY: ConnectorDescriptor[] = [
  manualAuditConnector.descriptor,
  authorizedFeedConnector.descriptor,
  structuredJsonLdConnector.descriptor,
];
