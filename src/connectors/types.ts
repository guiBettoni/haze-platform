import type { AvailabilityStatus, CurrencyCode, DataSourceType } from '../types/domain';

/**
 * Contrato independente para conectores de fontes de dados autorizadas.
 * Nenhum conector implementa scraping indiscriminado nem contorna bloqueios.
 * Cada registro importado deve preservar origem (connectorKey), URL permitida e timestamp.
 */
export interface RawSourceOfferRecord {
  externalId: string;
  connectorKey: string;
  sourceUrl: string;
  listingTitle: string;
  storeDomain: string;
  storeSku?: string;
  gtinEan?: string;
  mpn?: string;
  brandInternalRef?: string;
  size?: string;
  color?: string;
  printName?: string;
  priceCents: number;
  currency: CurrencyCode;
  availability: AvailabilityStatus;
  fetchedAtIso: string;
}

export interface ConnectorDescriptor {
  key: string;
  displayName: string;
  sourceType: DataSourceType;
  requiresAuthorization: boolean;
  supportedIdentifiers: Array<'gtin_ean' | 'mpn' | 'brand_internal_ref' | 'store_sku'>;
  policySummary: string;
}

export interface DataSourceConnector {
  readonly descriptor: ConnectorDescriptor;
  validateSourceUrl(url: string, allowedBaseUrl?: string): boolean;
  parsePayload(raw: unknown): RawSourceOfferRecord[];
}
