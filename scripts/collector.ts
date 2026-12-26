/**
 * HAZE — Motor de garimpo universal multi-adaptador (`scripts/collector.ts`)
 *
 * Estratégias suportadas:
 *   1. `universal-jsonld` — Sitemap XML/XML.GZ recursivo + JSON-LD (@type: "Product" / @graph) + fallback Wake/Fbits
 *   2. `climba`           — Sitemap XML/XML.GZ recursivo + canonical limpa + JSON-LD + `currentProductCatalog` + preços Pix
 *   3. `nuvemshop`        — /produtos/?page=X & /outlet/?page=X (Lost, MCD e lojas Nuvemshop)
 *   4. `vtex`             — /api/catalog_system/pub/products/search (AvailableQuantity > 0, EAN/GTIN-13, SKU)
 *   5. `shopify`          — /products.json?limit=250 (variants.available === true)
 *
 * Blindagem de integridade:
 *   - Strict Data Guard: descarta qualquer produto/oferta sem URL https:// válida, sem imagem https:// real,
 *     com price <= 0 ou sem nenhum tamanho em estoque (`inStock: true`).
 *   - Snapshot/Retenção individual por loja: preserva ofertas anteriores (revalidadas!) quando uma loja falha,
 *     retorna 0 itens ou tem 100% dos itens descartados pelo Data Guard.
 *   - Gravação atômica: grava em `public/catalog.json.tmp`, valida o JSON e executa `rename` atômico.
 *   - Backup automático em `.cache/last-good-catalog.json` (apenas fora de `--dry-run`).
 *   - `--dry-run` estritamente somente leitura: não cria diretórios, backups, snapshots nem altera o catálogo.
 *
 * Uso:
 *   npm run collect
 *   npm run collect -- --dry-run
 */

import * as cheerio from 'cheerio';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  classifyProductGender,
  classifyTaxonomy,
  mapSubcategoryToLegacyCategory,
  normalizeBrandName,
} from '../src/lib/taxonomy';
import type { Category, Product, StoreOffer, Universe } from '../src/types';

type StorePlatform = 'universal-jsonld' | 'climba' | 'nuvemshop' | 'vtex' | 'shopify';

type StoreRunStatus = 'ok' | 'retained_snapshot' | 'partial_errors' | 'empty' | 'failed';

interface StoreTarget {
  id: string;
  name: string;
  brandHint?: string;
  platform: StorePlatform;
  baseUrl: string;
  enabled: boolean;
  maxPages?: number;
  searchQuery?: string;
  searchQueries?: string[];
  defaultUniverse?: Universe;
}

interface StoreMetrics {
  store: string;
  storeKey: string;
  platform: StorePlatform;
  itemsRead: number;
  pagesRead: number;
  productPagesRead: number;
  productsFound: number;
  extracted: number;
  rejectedDataGuard: number;
  rejectionReasons: Record<string, number>;
  approved: number;
  mergedBySku: number;
  mergedByName: number;
  mergeExamples: string[];
  retainedFromSnapshot: number;
  connectionErrors: number;
  httpErrors: number;
  parseErrors: number;
  status: StoreRunStatus;
  notes: string[];
  failedPages: string[];
  brandCounts: Record<string, number>;
}

interface NuvemshopVariant {
  id?: number | string;
  option0?: string | null;
  option1?: string | null;
  option2?: string | null;
  options?: (string | null | undefined)[];
  available?: boolean;
  stock?: number | null;
  price_number?: number;
  compare_at_price_number?: number;
  sku?: string | null;
}

interface ShopifyVariant {
  id?: number | string;
  title?: string;
  option1?: string | null;
  option2?: string | null;
  option3?: string | null;
  price?: string | number;
  compare_at_price?: string | number | null;
  available?: boolean;
  inventory_quantity?: number;
}

interface ShopifyProduct {
  id?: number | string;
  title?: string;
  handle?: string;
  vendor?: string;
  product_type?: string;
  body_html?: string;
  tags?: string[] | string;
  options?: { name?: string }[];
  images?: { src?: string }[];
  variants?: ShopifyVariant[];
}

interface VtexInstallment {
  PaymentSystemName?: string;
  Value?: number;
  NumberOfInstallments?: number;
}

interface VtexItem {
  itemId?: string;
  name?: string;
  nameComplete?: string;
  ean?: string;
  Tamanho?: string[];
  Size?: string[];
  images?: { imageUrl?: string }[];
  sellers?: {
    sellerDefault?: boolean;
    commertialOffer?: {
      Price?: number;
      ListPrice?: number;
      AvailableQuantity?: number;
      IsAvailable?: boolean;
      Installments?: VtexInstallment[];
    };
  }[];
}

interface VtexProduct {
  productId?: string;
  productReference?: string;
  productName?: string;
  brand?: string;
  link?: string;
  description?: string;
  categories?: string[];
  items?: VtexItem[];
}

interface ClimbaCatalogVariantAttribute {
  refProductId?: number;
  variantAttributeValueId?: number | string;
  variantAttributeTypeCode?: string;
}

interface ClimbaCatalogVariantEntry {
  variant?: {
    id?: number | string;
    attributes?: ClimbaCatalogVariantAttribute[];
  };
  hasQuantityInStock?: boolean;
}

interface ClimbaCurrentProductCatalog {
  produtoId?: number | string;
  productDetailsVariantsCatalog?: ClimbaCatalogVariantEntry[];
  productDetailsAttributeTypesCatalog?: { typeCode?: string; name?: string }[];
}

class HttpError extends Error {
  status: number;
  url: string;
  constructor(status: number, url: string) {
    super(`HTTP ${status} em ${url}`);
    this.name = 'HttpError';
    this.status = status;
    this.url = url;
  }
}

class ConnectionError extends Error {
  url: string;
  constructor(message: string, url: string) {
    super(message);
    this.name = 'ConnectionError';
    this.url = url;
  }
}

class ParseError extends Error {
  url: string;
  constructor(message: string, url: string) {
    super(message);
    this.name = 'ParseError';
    this.url = url;
  }
}

const TARGET_BRANDS = [
  'lost',
  'mcd',
  'quiksilver',
  'rip curl',
  'ripcurl',
  'oakley',
  'rvca',
  'hang loose',
  'hangloose',
  'okdok',
  'ok dok',
  'hurley',
  'volcom',
];

const REQUEST_TIMEOUT_MS = 16000;
const REQUEST_DELAY_MS = 320;
const CLIMBA_REQUEST_DELAY_MS = 750;
const MAX_RETRIES = 3;
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const CANONICAL_NUMERIC = ['36', '38', '40', '42', '44', '46', '48'];
const CANONICAL_ALPHA = ['PP', 'P', 'M', 'G', 'GG', 'XG', 'U'];
const SIZE_ORDER = [...CANONICAL_NUMERIC, ...CANONICAL_ALPHA];

const NOISE_WORDS = new Set([
  'masculino',
  'masculina',
  'feminino',
  'feminina',
  'unissex',
  'original',
  'oficial',
  'colecao',
  'lancamento',
]);

const DEFAULT_BACKUP_PATH = '.cache/last-good-catalog.json';

function normalizeText(value: string | undefined | null): string {
  return (value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function slugify(value: string): string {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function stripHtml(value: string | undefined | null): string {
  if (!value) return '';
  return value
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function addNote(metrics: StoreMetrics, note: string) {
  if (metrics.notes.length < 8 && !metrics.notes.includes(note)) {
    metrics.notes.push(note);
  }
}

function rejectData(metrics: StoreMetrics, reason: string) {
  metrics.rejectedDataGuard++;
  metrics.rejectionReasons[reason] = (metrics.rejectionReasons[reason] ?? 0) + 1;
}

function recordError(metrics: StoreMetrics, err: unknown, fallbackContext?: string) {
  if (fallbackContext && metrics.failedPages.length < 40) metrics.failedPages.push(fallbackContext);
  if (err instanceof HttpError) {
    metrics.httpErrors++;
    addNote(metrics, `HTTP ${err.status}${fallbackContext ? ` (${fallbackContext})` : ''}`);
  } else if (err instanceof ParseError) {
    metrics.parseErrors++;
    addNote(metrics, err.message);
  } else if (err instanceof ConnectionError) {
    metrics.connectionErrors++;
    addNote(metrics, err.message);
  } else {
    const msg = err instanceof Error ? err.message : String(err);
    metrics.connectionErrors++;
    addNote(metrics, msg.slice(0, 120));
  }
}

function isValidHttpsUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function stripUrlQueryAndHash(url: string | undefined | null): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return '';
    parsed.search = '';
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function isValidImageUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('data:') ||
    lower.includes('base64') ||
    lower.includes('empty-placeholder') ||
    lower.includes('blank.gif') ||
    lower.includes('spacer.gif') ||
    lower.includes('placeholder.')
  ) {
    return false;
  }
  return isValidHttpsUrl(trimmed);
}

function resolveHttpsUrl(candidate: string | undefined | null, base: string): string {
  if (!candidate) return '';
  const trimmed = candidate.trim();
  if (!trimmed || trimmed.toLowerCase().startsWith('data:')) return '';
  try {
    const fixed = trimmed.startsWith('//') ? `https:${trimmed}` : trimmed;
    const abs = new URL(fixed, base);
    if (abs.protocol === 'http:') abs.protocol = 'https:';
    return abs.protocol === 'https:' ? abs.toString() : '';
  } catch {
    return '';
  }
}

function pickFromSrcset(srcset: string | undefined): string {
  if (!srcset) return '';
  const entries = srcset
    .split(',')
    .map((s) => s.trim().split(/\s+/)[0])
    .filter((u) => Boolean(u) && !u.toLowerCase().startsWith('data:'));
  return entries[entries.length - 1] ?? entries[0] ?? '';
}

async function fetchWithRetry(url: string, accept: string): Promise<Response> {
  if (!isValidHttpsUrl(url)) {
    throw new ConnectionError(`URL bloqueada (exige https://): ${url}`, url);
  }
  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          Accept: accept,
          'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
          'User-Agent': USER_AGENT,
        },
        signal: controller.signal,
      });
      if (!res.ok) {
        if ((res.status === 429 || res.status >= 500) && attempt < MAX_RETRIES) {
          const retryAfterHeader = res.headers.get('retry-after');
          const retryAfterSec = retryAfterHeader ? Number(retryAfterHeader) : NaN;
          const waitMs =
            Number.isFinite(retryAfterSec) && retryAfterSec > 0
              ? Math.min(retryAfterSec * 1000, 10000)
              : res.status === 429
                ? 2000 * Math.pow(2, attempt)
                : 800 * Math.pow(2, attempt);
          await sleep(waitMs);
          continue;
        }
        throw new HttpError(res.status, url);
      }
      return res;
    } catch (err) {
      if (err instanceof HttpError) {
        lastError = err;
        break;
      }
      const rawMsg = err instanceof Error ? err.message : String(err);
      const isAbort = err instanceof Error && (err.name === 'AbortError' || /abort|timeout/i.test(rawMsg));
      lastError = new ConnectionError(isAbort ? `Timeout em ${url}` : `Erro de conexão em ${url}: ${rawMsg}`, url);
      if (attempt < MAX_RETRIES) {
        await sleep(600 * Math.pow(2, attempt));
        continue;
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new ConnectionError(String(lastError), url);
}

async function fetchText(url: string, accept = 'text/html,application/xhtml+xml,application/xml'): Promise<string> {
  const res = await fetchWithRetry(url, accept);
  return res.text();
}

async function fetchBuffer(url: string, accept = 'application/xml,text/xml,application/gzip,*/*'): Promise<Buffer> {
  const res = await fetchWithRetry(url, accept);
  return Buffer.from(await res.arrayBuffer());
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetchWithRetry(url, 'application/json');
  const raw = await res.text();
  try {
    return JSON.parse(raw) as T;
  } catch (err) {
    throw new ParseError(`JSON inválido em ${url}: ${err instanceof Error ? err.message : String(err)}`, url);
  }
}

function parseBRLPrice(raw: string | undefined | null): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/R\$/gi, '').replace(/[^\d.,]/g, '').trim();
  if (!cleaned) return 0;
  if (cleaned.includes(',')) {
    const n = parseFloat(cleaned.replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? Number(n.toFixed(2)) : 0;
  }
  const n = parseFloat(cleaned);
  return Number.isFinite(n) && n > 0 ? Number(n.toFixed(2)) : 0;
}

function extractFirstBRLAmount(raw: string | undefined | null): number {
  if (!raw) return 0;
  const match = raw.match(/R\$\s*([\d.]+(?:,\d{2})?)/i);
  return match ? parseBRLPrice(match[1]) : 0;
}

/**
 * Padroniza tamanhos: "Tam 42", "42 - Preto", "G - Unico", "GG/XL" -> PP, P, M, G, GG, XG, U, 36..48.
 */
export function normalizeSize(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const parts = raw.split(/\s*[-/|]\s*/);
  for (const part of parts) {
    const cleaned = normalizeText(part)
      .replace(/\b(tam|tamanho|size|num|numero|br|brasil|usa)\b\.?/gi, ' ')
      .replace(/[^a-z0-9]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();

    if (!cleaned) continue;

    const numMatch = cleaned.match(/\b(36|38|40|42|44|46|48)\b/);
    if (numMatch) return numMatch[1];

    const token = cleaned.split(' ')[0];
    const aliasMap: Record<string, string> = {
      XS: 'PP',
      PP: 'PP',
      S: 'P',
      SM: 'P',
      SMALL: 'P',
      PEQUENO: 'P',
      P: 'P',
      M: 'M',
      MD: 'M',
      MED: 'M',
      MEDIUM: 'M',
      MEDIO: 'M',
      L: 'G',
      LG: 'G',
      LARGE: 'G',
      GRANDE: 'G',
      G: 'G',
      XL: 'GG',
      EXTRA: 'GG',
      GG: 'GG',
      XXL: 'XG',
      '2XL': 'XG',
      '3XL': 'XG',
      XXXL: 'XG',
      XG: 'XG',
      XGG: 'XG',
      U: 'U',
      UN: 'U',
      UNICO: 'U',
      UNIQUE: 'U',
      OS: 'U',
    };

    if (aliasMap[token]) return aliasMap[token];
  }
  return null;
}

function sortSizes(sizes: string[]): string[] {
  return [...sizes].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a);
    const ib = SIZE_ORDER.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b, 'pt-BR');
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
}

function inferCategory(raw: string): Category {
  const { subcategory } = classifyTaxonomy(raw);
  return mapSubcategoryToLegacyCategory(subcategory);
}

function inferUniverse(category: Category, text: string, fallback: Universe = 'surf'): Universe {
  const t = normalizeText(text);
  if (category === 'boardshort' || t.includes('surf') || t.includes('lycra') || t.includes('rash')) {
    return 'surf';
  }
  if (
    category === 'calca' ||
    category === 'tenis' ||
    category === 'moletom' ||
    t.includes('skate') ||
    t.includes('street')
  ) {
    return 'skate';
  }
  return fallback;
}

function inferBrand(title: string, store: StoreTarget, explicitBrand?: string): string {
  if (explicitBrand && explicitBrand.trim().length > 0) return normalizeBrandName(explicitBrand.trim().slice(0, 80));
  if (store.brandHint) return normalizeBrandName(store.brandHint);
  const t = normalizeText(title);
  if (t.includes('quiksilver')) return normalizeBrandName('Quiksilver');
  if (t.includes('rip curl') || t.includes('ripcurl')) return normalizeBrandName('Rip Curl');
  if (t.includes('hang loose') || t.includes('hangloose')) return normalizeBrandName('Hang Loose');
  if (t.includes('oakley')) return normalizeBrandName('Oakley');
  if (t.includes('rvca')) return normalizeBrandName('RVCA');
  if (t.includes('mcd')) return normalizeBrandName('MCD');
  if (t.includes('lost')) return normalizeBrandName('Lost');
  if (t.includes('okdok') || t.includes('ok dok')) return normalizeBrandName('Okdok');
  if (t.includes('hurley')) return normalizeBrandName('Hurley');
  if (t.includes('volcom')) return normalizeBrandName('Volcom');
  return normalizeBrandName(store.name);
}

function normalizeProductKey(brand: string, name: string): string {
  const brandNorm = normalizeText(brand).replace(/[^a-z0-9]/g, '');
  const tokens = normalizeText(name)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 0 && !NOISE_WORDS.has(t) && t !== brandNorm);
  return `${brandNorm}::${Array.from(new Set(tokens)).sort().join('-')}`;
}

function matchesTargetBrandInUrl(url: string): boolean {
  let pathPart = '';
  try {
    pathPart = normalizeText(new URL(url).pathname);
  } catch {
    pathPart = normalizeText(url);
  }
  return TARGET_BRANDS.some((b) => {
    const slug = b.replace(/\s+/g, '-');
    const escaped = slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[-_/])${escaped}([-_/]|$)`, 'i');
    return regex.test(pathPart);
  });
}

function isProductUrl(url: string, mode: 'climba' | 'universal-jsonld'): boolean {
  let pathname = '';
  try {
    pathname = new URL(url).pathname.toLowerCase();
  } catch {
    return false;
  }
  if (pathname.endsWith('.xml') || pathname.endsWith('.xml.gz') || pathname.endsWith('.gz')) {
    return false;
  }
  if (/^\/(fabricante|marcas|marca|categoria|categorias|busca|account|login|checkout|blog)(\/|$)/.test(pathname)) {
    return false;
  }
  if (mode === 'climba') {
    return /\/p\/[^/]+/.test(pathname);
  }
  return /\/(produto|p|products)\/[^/]+/.test(pathname);
}

function formatNowTag(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${min}`;
}

function formatMonthTag(date: Date): string {
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${months[date.getMonth()]}/${String(date.getFullYear()).slice(-2)}`;
}

// --- Shared Sitemap Recursive + Gzip Loader ---
function extractXmlLocs(xml: string): string[] {
  const locs: string[] = [];
  const regex = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    if (match[1]) {
      const cleaned = match[1].trim().replace(/&amp;/g, '&');
      locs.push(cleaned);
    }
  }
  return locs;
}

function isGzipBuffer(buf: Buffer): boolean {
  return buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b;
}

async function fetchSitemapXml(url: string): Promise<string> {
  const buf = await fetchBuffer(url);
  if (buf.length === 0) {
    throw new ParseError(`Sitemap vazio em ${url}`, url);
  }
  if (isGzipBuffer(buf)) {
    try {
      return zlib.gunzipSync(buf).toString('utf8');
    } catch (err) {
      throw new ParseError(`Falha ao descomprimir gzip em ${url}: ${err instanceof Error ? err.message : String(err)}`, url);
    }
  }
  const text = buf.toString('utf8');
  if (url.toLowerCase().endsWith('.gz') && !text.includes('<urlset') && !text.includes('<sitemapindex')) {
    throw new ParseError(`Conteúdo .gz inválido (não é XML) em ${url}`, url);
  }
  return text;
}

async function fetchSitemapProductUrls(
  base: string,
  mode: 'climba' | 'universal-jsonld',
  metrics: StoreMetrics,
): Promise<string[]> {
  const visited = new Set<string>();
  const productUrls: string[] = [];
  const seenProducts = new Set<string>();
  async function walk(sitemapUrl: string, depth: number): Promise<boolean> {
    if (visited.has(sitemapUrl)) return false;
    visited.add(sitemapUrl);

    let xml = '';
    try {
      xml = await fetchSitemapXml(sitemapUrl);
    } catch (err) {
      if (depth === 0) throw err;
      recordError(metrics, err, 'sub-sitemap');
      return false;
    }
    metrics.pagesRead++;

    const isIndex = /<sitemapindex[\s>]/i.test(xml);
    const locs = extractXmlLocs(xml);

    if (isIndex) {
      for (const loc of locs) {
        if (!isValidHttpsUrl(loc)) continue;
        if (productUrls.length > 0 && productUrls.length % 1000 === 0) {
          console.log(`[HAZE collector] ${metrics.store}: ${productUrls.length} URLs de produto encontradas no sitemap.`);
        }
        await sleep(REQUEST_DELAY_MS);
        await walk(loc, depth + 1);
      }
      return true;
    }

    // Keep every unique product URL for configured brands; no fixed URL cap.
    for (const loc of locs) {
      if (!isValidHttpsUrl(loc)) continue;
      if (!isProductUrl(loc, mode)) continue;
      if (!matchesTargetBrandInUrl(loc)) continue;
      const clean = stripUrlQueryAndHash(loc) || loc;
      if (seenProducts.has(clean)) continue;
      seenProducts.add(clean);
      productUrls.push(clean);
    }
    return true;
  }

  let rootLoaded = false;
  for (const rootCandidate of [`${base}/sitemap.xml`, `${base}/sitemap_index.xml`]) {
    try {
      rootLoaded = await walk(rootCandidate, 0);
      if (rootLoaded) break;
    } catch (err) {
      // Fallback to /sitemap_index.xml only if /sitemap.xml returned 404
      if (rootCandidate.endsWith('/sitemap.xml') && err instanceof HttpError && err.status === 404) {
        continue;
      }
      recordError(metrics, err, 'sitemap');
      break;
    }
  }

  if (!rootLoaded) {
    addNote(metrics, 'Não foi possível carregar sitemap.xml/sitemap_index.xml');
  }

  return productUrls;
}

function collectJsonLdProducts(node: unknown, out: Record<string, unknown>[]) {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLdProducts(item, out);
    return;
  }
  if (typeof node !== 'object') return;
  const obj = node as Record<string, unknown>;
  const typeVal = obj['@type'];
  const isProduct =
    typeVal === 'Product' || (Array.isArray(typeVal) && typeVal.includes('Product'));
  if (isProduct) out.push(obj);
  if (obj['@graph']) collectJsonLdProducts(obj['@graph'], out);
}

// Safe brace-balanced extractor for `var currentProductCatalog = {...};`
function extractBalancedJsonObject(source: string, markerRegex: RegExp): string | null {
  const match = markerRegex.exec(source);
  if (!match) return null;
  const start = source.indexOf('{', match.index);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let quoteChar = '';
  let escapeNext = false;

  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (inString) {
      if (escapeNext) {
        escapeNext = false;
      } else if (ch === '\\') {
        escapeNext = true;
      } else if (ch === quoteChar) {
        inString = false;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      inString = true;
      quoteChar = ch;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return source.slice(start, i + 1);
      }
    }
  }
  return null;
}

// Safe bracket-balanced extractor for `LS.variants = [...];`
function extractBalancedJsonArray(source: string, markerRegex: RegExp): string | null {
  const match = markerRegex.exec(source);
  if (!match) return null;
  const start = source.indexOf('[', match.index);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let quoteChar = '';
  let escapeNext = false;

  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (inString) {
      if (escapeNext) {
        escapeNext = false;
      } else if (ch === '\\') {
        escapeNext = true;
      } else if (ch === quoteChar) {
        inString = false;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      inString = true;
      quoteChar = ch;
    } else if (ch === '[') {
      depth++;
    } else if (ch === ']') {
      depth--;
      if (depth === 0) {
        return source.slice(start, i + 1);
      }
    }
  }
  return null;
}

function hasOutOfStockMarker($: cheerio.CheerioAPI, el: Parameters<cheerio.CheerioAPI>[0]): boolean {
  const blockedClasses = [
    'no-stock',
    'btn-variant-no-stock',
    'js-insta-variant-no-stock',
    'out-of-stock',
    'soldout',
    'disabled',
    'indisponivel',
    'sem-estoque',
  ];
  let current = $(el);
  for (let hop = 0; hop < 3 && current.length > 0; hop++) {
    const cls = (current.attr('class') ?? '').toLowerCase();
    if (blockedClasses.some((b) => cls.includes(b))) return true;
    if (current.is('[disabled]') || current.attr('disabled') !== undefined) return true;
    if ((current.attr('aria-disabled') ?? '').toLowerCase() === 'true') return true;
    current = current.parent();
  }
  return false;
}

function extractNuvemshopSize(v: NuvemshopVariant): string | null {
  const candidates: (string | null | undefined)[] = [v.option0, v.option1, v.option2];
  if (Array.isArray(v.options)) {
    candidates.push(...v.options);
  }
  for (const c of candidates) {
    if (typeof c !== 'string' || !c.trim()) continue;
    const norm = normalizeSize(c);
    if (norm) return norm;
  }
  return null;
}

function createMetrics(store: StoreTarget): StoreMetrics {
  return {
    store: store.name,
    storeKey: normalizeText(store.name),
    platform: store.platform,
    itemsRead: 0,
    pagesRead: 0,
    productPagesRead: 0,
    productsFound: 0,
    extracted: 0,
    rejectedDataGuard: 0,
    rejectionReasons: {},
    approved: 0,
    mergedBySku: 0,
    mergedByName: 0,
    mergeExamples: [],
    retainedFromSnapshot: 0,
    connectionErrors: 0,
    httpErrors: 0,
    parseErrors: 0,
    status: 'ok',
    notes: [],
    failedPages: [],
    brandCounts: {},
  };
}

function countProductsByBrand(products: Product[]): Record<string, number> {
  const counts = new Map<string, number>();
  for (const product of products) {
    const brand = normalizeBrandName(product.brand);
    if (brand) counts.set(brand, (counts.get(brand) ?? 0) + 1);
  }
  return Object.fromEntries([...counts].sort(([a], [b]) => a.localeCompare(b, 'pt-BR')));
}

// --- Adapter 1: Nuvemshop (lost.com.br, mcdbrasil.com e lojas Nuvemshop) ---
// --- Adapter 1: Nuvemshop (lost.com.br, mcdbrasil.com — 2 passos: vitrine → página do produto) ---
interface NuvemshopDiscovery {
  url: string;
  fallbackName: string;
  fallbackImageUrl: string;
}

const NUVEMSHOP_CONCURRENCY = 3;
const NUVEMSHOP_PRODUCT_DELAY_MS = 180;

async function collectNuvemshop(target: StoreTarget, metrics: StoreMetrics): Promise<Product[]> {
  const base = target.baseUrl.replace(/\/+$/, '');
  const maxPages = Math.max(1, target.maxPages ?? 30);
  const paths = ['/produtos/', '/outlet/'];
  const discovered: NuvemshopDiscovery[] = [];
  const seenUrls = new Set<string>();
  const now = new Date();
  const updatedAt = formatNowTag(now);
  const monthTag = formatMonthTag(now);
  const lastVerifiedAt = now.toISOString();

  // Step 1: Discover unique active product URLs from listing pages (never trust listing sizes!)
  for (const listPath of paths) {
    for (let page = 1; page <= maxPages; page++) {
      const pageUrl = `${base}${listPath}?page=${page}`;
      let html = '';
      try {
        html = await fetchText(pageUrl);
      } catch (err) {
        if (err instanceof HttpError && err.status === 404 && (page > 1 || listPath === '/outlet/')) {
          break;
        }
        recordError(metrics, err, `${listPath}?page=${page}`);
        break;
      }
      metrics.pagesRead++;

      const $ = cheerio.load(html);
      const cards = $('.js-item-product, [data-product-id]');
      if (cards.length === 0) break;

      let addedOnPage = 0;

      cards.each((_, el) => {
        const card = $(el);
        const cardText = normalizeText(card.text());
        const linkEl = card.find('a.js-product-item-link, a.item-link, a[href*="/produtos/"]').first();
        const rawStoreUrl = resolveHttpsUrl(linkEl.attr('href'), base);
        const storeUrl = stripUrlQueryAndHash(rawStoreUrl) || rawStoreUrl;
        if (!storeUrl || !isValidHttpsUrl(storeUrl)) {
          rejectData(metrics, 'vitrine sem URL de produto https válida');
          return;
        }
        if (seenUrls.has(storeUrl)) return;
        seenUrls.add(storeUrl);
        addedOnPage++;
        metrics.productsFound++;

        if (cardText.includes('esgotado') || card.find('.label-no-stock, .js-item-stock-out').length > 0) {
          metrics.itemsRead++;
          rejectData(metrics, 'esgotado na vitrine');
          return;
        }

        const fallbackName = stripHtml(
          card.find('.js-item-name, .item-name, h2, h3').first().text() || linkEl.attr('title'),
        );
        const imgEl = card.find('img.js-item-image, img').first();
        const rawImg =
          pickFromSrcset(imgEl.attr('data-srcset')) ||
          imgEl.attr('data-src') ||
          pickFromSrcset(imgEl.attr('srcset')) ||
          imgEl.attr('src') ||
          '';
        const fallbackImageUrl = resolveHttpsUrl(rawImg, base);

        discovered.push({ url: storeUrl, fallbackName, fallbackImageUrl });
      });

      if (addedOnPage === 0) break;
      await sleep(REQUEST_DELAY_MS);
    }
  }

  // Step 2: Visit each individual product page with controlled concurrency to verify REAL per-size stock & Pix price
  const collected: Product[] = [];
  let cursor = 0;

  async function processOne(entry: NuvemshopDiscovery): Promise<void> {
    metrics.itemsRead++;
    try {
      const html = await fetchText(entry.url);
      metrics.productPagesRead++;
      const $ = cheerio.load(html);

      const canonicalRaw = $('link[rel="canonical"]').attr('href');
      const storeUrl =
        stripUrlQueryAndHash(resolveHttpsUrl(canonicalRaw, base)) || entry.url;
      if (!isValidHttpsUrl(storeUrl)) {
        rejectData(metrics, 'URL canônica inválida');
        return;
      }

      const name =
        stripHtml($('h1.js-product-name, h1[itemprop="name"], h1').first().text()) ||
        stripHtml($('meta[property="og:title"]').attr('content')) ||
        entry.fallbackName;
      if (!name) {
        rejectData(metrics, 'nome ausente');
        return;
      }

      // Real product image
      const ogImg = resolveHttpsUrl($('meta[property="og:image"]').attr('content'), base);
      const slideImgEl = $('.js-product-slide img, .product-image img').first();
      const slideRaw =
        pickFromSrcset(slideImgEl.attr('data-srcset')) ||
        slideImgEl.attr('data-src') ||
        pickFromSrcset(slideImgEl.attr('srcset')) ||
        slideImgEl.attr('src') ||
        '';
      const slideImg = resolveHttpsUrl(slideRaw, base);
      const imageUrl = isValidImageUrl(ogImg)
        ? ogImg
        : isValidImageUrl(slideImg)
          ? slideImg
          : entry.fallbackImageUrl;
      if (!isValidImageUrl(imageUrl)) {
        rejectData(metrics, 'imagem ausente ou inválida');
        return;
      }

      // Extract base DOM prices strictly from main product area
      let price = parseBRLPrice($('#price_display, .js-price-display').first().text());
      let originalPrice = parseBRLPrice($('#compare_price_display, .js-compare-price-display').first().text());

      // Extract verified Pix price (`R$ 67,41 via PIX` / `.js-payment-discount-price-product`)
      let pixPrice = 0;
      const paymentDiscountName = normalizeText($('.js-payment-discount-name-product').first().text());
      const paymentDiscountValue = parseBRLPrice($('.js-payment-discount-price-product').first().text());
      if (paymentDiscountValue > 0 && paymentDiscountName.includes('pix')) {
        pixPrice = paymentDiscountValue;
      } else {
        const pixWording = $('.js-pix-discount-wording, .pdp-price__pix').first().text();
        if (/pix/i.test(pixWording)) {
          pixPrice = extractFirstBRLAmount(pixWording);
        }
      }

      // Extract exact per-size availability from `LS.variants = [...]`
      const sizeSet = new Set<string>();
      let hasLsVariants = false;
      let gtin13: string | undefined;
      let skuRef: string | undefined;
      let variantMinPrice = Infinity;
      let variantMaxCompare = 0;

      const variantsJsonRaw = extractBalancedJsonArray(html, /LS\.variants\s*=/);
      if (variantsJsonRaw) {
        try {
          const parsed = JSON.parse(variantsJsonRaw) as NuvemshopVariant[];
          if (Array.isArray(parsed)) {
            hasLsVariants = true;
            for (const v of parsed) {
              const isAvail =
                v.available === true &&
                (typeof v.stock === 'number' ? v.stock > 0 : true);
              if (!isAvail) continue;

              if (typeof v.price_number === 'number' && Number.isFinite(v.price_number) && v.price_number > 0) {
                if (v.price_number < variantMinPrice) variantMinPrice = v.price_number;
              }
              if (
                typeof v.compare_at_price_number === 'number' &&
                Number.isFinite(v.compare_at_price_number) &&
                v.compare_at_price_number > variantMaxCompare
              ) {
                variantMaxCompare = v.compare_at_price_number;
              }
              if (!skuRef && typeof v.sku === 'string' && v.sku.trim()) {
                skuRef = v.sku.trim();
              }
              if (!gtin13 && typeof v.sku === 'string') {
                const digits = v.sku.replace(/\D/g, '');
                if (digits.length >= 12) gtin13 = digits;
              }
              const norm = extractNuvemshopSize(v);
              if (norm) sizeSet.add(norm);
            }
          }
        } catch {
          metrics.parseErrors++;
          addNote(metrics, 'LS.variants JSON inválido em página Nuvemshop');
        }
      }

      // DOM fallback ONLY if `LS.variants` is absent (never trust unhydrated DOM when LS.variants exists!)
      if (!hasLsVariants) {
        const variantScope = $('#product_form, .js-product-container').first();
        const buttons = (variantScope.length > 0 ? variantScope : $('body')).find(
          '.js-insta-variant, .btn-variant, [data-option]',
        );
        buttons.each((_, bEl) => {
          if (hasOutOfStockMarker($, bEl)) return;
          const node = $(bEl);
          const rawVal = node.attr('data-option') || node.text();
          if (rawVal && rawVal.length <= 20) {
            const norm = normalizeSize(rawVal);
            if (norm) sizeSet.add(norm);
          }
        });
      }

      if (Number.isFinite(variantMinPrice) && variantMinPrice > 0) {
        price = variantMinPrice;
      }
      if (variantMaxCompare > originalPrice) {
        originalPrice = variantMaxCompare;
      }

      const sizesAvailable = sortSizes(Array.from(sizeSet));
      if (price <= 0 || sizesAvailable.length === 0) {
        rejectData(metrics, price <= 0 ? 'preço ausente/inválido' : 'sem tamanho em estoque confirmado');
        return;
      }

      const validPixPrice =
        pixPrice > 0 && pixPrice < price ? Number(pixPrice.toFixed(2)) : undefined;

      const brand = inferBrand(name, target);
      const category = inferCategory(`${name} ${storeUrl}`);
      const universe = inferUniverse(category, `${name} ${storeUrl}`, target.defaultUniverse ?? 'surf');

      collected.push({
        id: `prod-${slugify(`${brand}-${name}`)}`,
        slug: slugify(`${brand}-${name}`),
        brand,
        name,
        category,
        universe,
        imageUrl,
        description: `${name} — ${brand}.`,
        sku: skuRef,
        gtin13,
        lastVerifiedAt,
        offers: [
          {
            id: `${target.id}-ns-${slugify(skuRef || name)}`,
            storeName: target.name,
            storeUrl,
            price: Number(price.toFixed(2)),
            originalPrice: originalPrice > price ? Number(originalPrice.toFixed(2)) : undefined,
            pixPrice: validPixPrice,
            pixDiscount: validPixPrice ? true : undefined,
            sizesAvailable,
            updatedAt,
            inStock: true,
          },
        ],
        priceHistory: [{ date: monthTag, price: Number(price.toFixed(2)) }],
      });
    } catch (err) {
      recordError(metrics, err, 'produto nuvemshop');
    }
  }

  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= discovered.length) break;
      await processOne(discovered[idx]);
      await sleep(NUVEMSHOP_PRODUCT_DELAY_MS);
    }
  }

  const workerCount = Math.min(NUVEMSHOP_CONCURRENCY, discovered.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  return collected;
}

// --- Adapter 2: Universal JSON-LD (sitemap.xml/.xml.gz recursivo + JSON-LD + fallback Wake/Fbits) ---
async function collectUniversalJsonLd(target: StoreTarget, metrics: StoreMetrics): Promise<Product[]> {
  const base = target.baseUrl.replace(/\/+$/, '');
  const now = new Date();
  const updatedAt = formatNowTag(now);
  const monthTag = formatMonthTag(now);
  const lastVerifiedAt = now.toISOString();

  const productUrls = await fetchSitemapProductUrls(base, 'universal-jsonld', metrics);
  metrics.productsFound = productUrls.length;
  const collected: Product[] = [];

  for (const pUrl of productUrls) {
    metrics.itemsRead++;
    try {
      const html = await fetchText(pUrl);
      metrics.productPagesRead++;
      const $ = cheerio.load(html);
      const ldProducts: Record<string, unknown>[] = [];
      let jsonLdParseFailed = false;

      $('script[type="application/ld+json"]').each((_, el) => {
        const raw = $(el).contents().text().trim();
        if (!raw) return;
        try {
          collectJsonLdProducts(JSON.parse(raw), ldProducts);
        } catch {
          jsonLdParseFailed = true;
        }
      });

      const ld = ldProducts[0];
      if (!ld) {
        if (jsonLdParseFailed) {
          metrics.parseErrors++;
          addNote(metrics, 'JSON-LD malformado em página de produto');
        } else {
          rejectData(metrics, 'sem JSON-LD Product');
          addNote(metrics, 'Produto sem JSON-LD @type:Product');
        }
        continue;
      }

      const name = typeof ld.name === 'string' ? stripHtml(ld.name) : '';
      if (!name) {
        rejectData(metrics, 'nome ausente');
        continue;
      }

      const brandRaw =
        typeof ld.brand === 'string'
          ? ld.brand
          : ld.brand && typeof ld.brand === 'object' && typeof (ld.brand as { name?: unknown }).name === 'string'
            ? (ld.brand as { name: string }).name
            : undefined;
      const brand = inferBrand(name, target, brandRaw);

      const rawImg = Array.isArray(ld.image)
        ? String(ld.image[0] ?? '')
        : typeof ld.image === 'string'
          ? ld.image
          : '';
      const imageUrl = resolveHttpsUrl(rawImg, base);
      if (!isValidImageUrl(imageUrl)) {
        rejectData(metrics, 'imagem ausente ou inválida');
        addNote(metrics, 'Produto descartado por imagem inválida');
        continue;
      }

      const sku = typeof ld.sku === 'string' ? ld.sku.trim() : undefined;
      const gtin13 = typeof ld.gtin13 === 'string' ? ld.gtin13.replace(/\D/g, '') : undefined;

      const rawOffers = Array.isArray(ld.offers)
        ? ld.offers
        : ld.offers && typeof ld.offers === 'object'
          ? [ld.offers]
          : [];

      const canonicalRaw = $('link[rel="canonical"]').attr('href');
      const canonicalClean = stripUrlQueryAndHash(resolveHttpsUrl(canonicalRaw, base));
      let offerUrl = canonicalClean || stripUrlQueryAndHash(pUrl) || pUrl;

      let minPrice = Infinity;
      let originalPrice = 0;
      const sizeSet = new Set<string>();

      for (const ro of rawOffers) {
        if (!ro || typeof ro !== 'object') continue;
        const o = ro as Record<string, unknown>;
        const avail = String(o.availability ?? '');
        if (!avail.includes('InStock')) continue;

        const price = Number(String(o.price ?? '').replace(',', '.'));
        if (!Number.isFinite(price) || price <= 0) continue;
        if (price < minPrice) {
          minPrice = price;
          if (!canonicalClean && typeof o.url === 'string') {
            const abs = stripUrlQueryAndHash(resolveHttpsUrl(o.url, base));
            if (abs) offerUrl = abs;
          }
        }

        const sizeCandidate = typeof o.size === 'string' ? o.size : typeof o.name === 'string' ? o.name : '';
        const norm = normalizeSize(sizeCandidate);
        if (norm) sizeSet.add(norm);
      }

      // Extract optional originalPrice ("De: R$ ...") in Wake / generic product HTML
      const deMatch = $('body')
        .clone()
        .find('script, style, .carousel, .owl-carousel, .related')
        .remove()
        .end()
        .text()
        .match(/De:\s*R\$\s*([\d.]+(?:,\d{2})?)/i);
      if (deMatch) {
        const parsedDe = parseBRLPrice(deMatch[1]);
        if (parsedDe > originalPrice) originalPrice = parsedDe;
      }

      // Wake / Fbits radio size selector fallback: input[type="radio"][attribute-id][attribute-value]
      if (sizeSet.size === 0) {
        const allLabels = $('label');
        $('input[type="radio"][attribute-id][attribute-value]').each((_, rEl) => {
          const input = $(rEl);
          if (input.is('[disabled]') || input.attr('disabled') !== undefined) {
            return;
          }
          const inputId = input.attr('id');
          const label = inputId
            ? allLabels.filter((__, lEl) => $(lEl).attr('for') === inputId).first()
            : input.next('label');
          const labelCls = (label.attr('class') ?? '').toLowerCase();
          if (
            labelCls.includes('opacity-50') ||
            labelCls.includes('cursor-not-allowed') ||
            labelCls.includes('disabled') ||
            labelCls.includes('soldout') ||
            labelCls.includes('outofstock')
          ) {
            return;
          }
          const rawVal = input.attr('attribute-value') || label.text();
          if (rawVal && rawVal.length <= 20) {
            const norm = normalizeSize(rawVal);
            if (norm) sizeSet.add(norm);
          }
        });
      }

      // Generic HTML size selector fallback
      if (sizeSet.size === 0) {
        $('[data-size], [data-value], .size-swatch, .swatch-element, .product-size option').each((_, sEl) => {
          const node = $(sEl);
          const cls = (node.attr('class') ?? '').toLowerCase();
          if (cls.includes('disabled') || cls.includes('soldout') || cls.includes('outofstock') || node.is('[disabled]')) {
            return;
          }
          const rawVal = node.attr('data-size') || node.attr('data-value') || node.text();
          if (rawVal && rawVal.length <= 20) {
            const norm = normalizeSize(rawVal);
            if (norm) sizeSet.add(norm);
          }
        });
      }

      const sizesAvailable = sortSizes(Array.from(sizeSet));
      if (!Number.isFinite(minPrice) || minPrice <= 0 || sizesAvailable.length === 0) {
        rejectData(metrics, !Number.isFinite(minPrice) || minPrice <= 0 ? 'sem oferta em estoque/preço válido' : 'sem tamanho identificável em estoque');
        addNote(
          metrics,
          !Number.isFinite(minPrice) || minPrice <= 0
            ? 'Produto sem oferta InStock/preço > 0'
            : 'Produto sem tamanhos disponíveis identificáveis',
        );
        continue;
      }

      const category = inferCategory(`${name} ${pUrl}`);
      const universe = inferUniverse(category, `${name} ${pUrl}`, target.defaultUniverse ?? 'surf');

      collected.push({
        id: `prod-${slugify(`${brand}-${name}`)}`,
        slug: slugify(`${brand}-${name}`),
        brand,
        name,
        category,
        universe,
        imageUrl,
        description: stripHtml(typeof ld.description === 'string' ? ld.description : '') || `${name} — ${brand}.`,
        sku,
        gtin13: gtin13 && gtin13.length >= 12 ? gtin13 : undefined,
        lastVerifiedAt,
        offers: [
          {
            id: `${target.id}-ld-${slugify(sku || name)}`,
            storeName: target.name,
            storeUrl: offerUrl,
            price: Number(minPrice.toFixed(2)),
            originalPrice: originalPrice > minPrice ? Number(originalPrice.toFixed(2)) : undefined,
            sizesAvailable,
            updatedAt,
            inStock: true,
          },
        ],
        priceHistory: [{ date: monthTag, price: Number(minPrice.toFixed(2)) }],
      });
    } catch (err) {
      recordError(metrics, err, 'produto');
    }
    await sleep(REQUEST_DELAY_MS);
  }

  return collected;
}

// --- Adapter 3: Climba Commerce (Session Store, Rock City) ---
async function collectClimba(target: StoreTarget, metrics: StoreMetrics): Promise<Product[]> {
  const base = target.baseUrl.replace(/\/+$/, '');
  const now = new Date();
  const updatedAt = formatNowTag(now);
  const monthTag = formatMonthTag(now);
  const lastVerifiedAt = now.toISOString();

  const productUrls = await fetchSitemapProductUrls(base, 'climba', metrics);
  metrics.productsFound = productUrls.length;
  const collected: Product[] = [];

  for (const pUrl of productUrls) {
    metrics.itemsRead++;
    try {
      const html = await fetchText(pUrl);
      metrics.productPagesRead++;
      const $ = cheerio.load(html);

      // Clean canonical URL (removes ?c=...&t=... variant params to prevent duplicate offers)
      const canonicalRaw = $('link[rel="canonical"]').attr('href');
      const canonicalUrl = stripUrlQueryAndHash(resolveHttpsUrl(canonicalRaw, base));
      const storeUrl = canonicalUrl || stripUrlQueryAndHash(pUrl);
      if (!isValidHttpsUrl(storeUrl)) {
        rejectData(metrics, 'URL canônica inválida');
        continue;
      }

      const ldProducts: Record<string, unknown>[] = [];
      let jsonLdParseFailed = false;
      $('script[type="application/ld+json"]').each((_, el) => {
        const raw = $(el).contents().text().trim();
        if (!raw) return;
        try {
          collectJsonLdProducts(JSON.parse(raw), ldProducts);
        } catch {
          jsonLdParseFailed = true;
        }
      });

      const ld = ldProducts[0];
      if (!ld) {
        if (jsonLdParseFailed) {
          metrics.parseErrors++;
          addNote(metrics, 'JSON-LD malformado em página Climba');
        } else {
          rejectData(metrics, 'sem JSON-LD Product');
          addNote(metrics, 'Produto Climba sem JSON-LD @type:Product');
        }
        continue;
      }

      const name = typeof ld.name === 'string' ? stripHtml(ld.name) : '';
      if (!name) {
        rejectData(metrics, 'nome ausente');
        continue;
      }

      const brandRaw =
        typeof ld.brand === 'string'
          ? ld.brand
          : ld.brand && typeof ld.brand === 'object' && typeof (ld.brand as { name?: unknown }).name === 'string'
            ? (ld.brand as { name: string }).name
            : undefined;
      const brand = inferBrand(name, target, brandRaw);

      const rawImg = Array.isArray(ld.image)
        ? String(ld.image[0] ?? '')
        : typeof ld.image === 'string'
          ? ld.image
          : '';
      const imageUrl = resolveHttpsUrl(rawImg, base);
      if (!isValidImageUrl(imageUrl)) {
        rejectData(metrics, 'imagem ausente ou inválida');
        addNote(metrics, 'Produto Climba sem imagem https válida');
        continue;
      }

      const sku = typeof ld.sku === 'string' ? ld.sku.trim() : undefined;
      const gtin13 = typeof ld.gtin13 === 'string' ? ld.gtin13.replace(/\D/g, '') : undefined;

      // Check JSON-LD offer availability + baseline price
      const rawOffers = Array.isArray(ld.offers)
        ? ld.offers
        : ld.offers && typeof ld.offers === 'object'
          ? [ld.offers]
          : [];
      let ldPrice = 0;
      let ldExplicitlyOutOfStock = false;
      for (const ro of rawOffers) {
        if (!ro || typeof ro !== 'object') continue;
        const o = ro as Record<string, unknown>;
        const avail = String(o.availability ?? '');
        if (avail.includes('OutOfStock') || avail.includes('SoldOut') || avail.includes('Discontinued')) {
          ldExplicitlyOutOfStock = true;
        }
        const p = Number(String(o.price ?? '').replace(',', '.'));
        if (Number.isFinite(p) && p > 0 && (ldPrice === 0 || p < ldPrice)) {
          ldPrice = p;
        }
      }

      if (ldExplicitlyOutOfStock) {
        rejectData(metrics, 'esgotado conforme JSON-LD');
        continue;
      }

      // Extract `var currentProductCatalog = {...}` and verify per-size `hasQuantityInStock === true`
      const catalogRaw = extractBalancedJsonObject(html, /var\s+currentProductCatalog\s*=/);
      if (!catalogRaw) {
        metrics.parseErrors++;
        addNote(metrics, 'currentProductCatalog ausente no HTML Climba');
        continue;
      }

      let catalogData: ClimbaCurrentProductCatalog;
      try {
        catalogData = JSON.parse(catalogRaw) as ClimbaCurrentProductCatalog;
      } catch {
        metrics.parseErrors++;
        addNote(metrics, 'currentProductCatalog JSON inválido');
        continue;
      }

      const inStockSizeIds = new Set<string>();
      for (const entry of catalogData.productDetailsVariantsCatalog ?? []) {
        if (entry.hasQuantityInStock !== true) continue;
        for (const attr of entry.variant?.attributes ?? []) {
          if (attr.variantAttributeTypeCode === 't' && attr.variantAttributeValueId !== undefined) {
            inStockSizeIds.add(String(attr.variantAttributeValueId).trim());
          }
        }
      }

      // Map in-stock `typeCode === 't'` IDs to real size labels via `li.opcao[data-attribute-value-name]`
      const sizeSet = new Set<string>();
      if (inStockSizeIds.size > 0) {
        $('li.opcao[data-attribute-value-name]').each((_, liEl) => {
          const li = $(liEl);
          const cls = (li.attr('class') ?? '').toLowerCase();
          if (cls.includes('indispon') || cls.includes('esgot') || cls.includes('disabled') || cls.includes('sem-estoque')) {
            return;
          }
          const sizeInput = li.find('input[name="t"]').first();
          if (sizeInput.length === 0) return;
          const attrValueId = String(sizeInput.attr('value') ?? '').trim();
          if (!attrValueId || !inStockSizeIds.has(attrValueId)) return;
          const attrLabel = li.attr('data-attribute-value-name') || li.text();
          const norm = normalizeSize(attrLabel);
          if (norm) sizeSet.add(norm);
        });
      }

      const sizesAvailable = sortSizes(Array.from(sizeSet));
      if (sizesAvailable.length === 0) {
        rejectData(metrics, 'sem tamanho em estoque confirmado');
        addNote(metrics, 'Produto Climba sem tamanhos com hasQuantityInStock=true');
        continue;
      }

      // Extract full price (originalPrice), regular price and Pix price from main product DOM
      const scopedDoc = cheerio.load(html);
      scopedDoc('.vitrine, .carousel, .owl-carousel, .swiper, .related, .similares, .produtos-relacionados').remove();

      const oldPriceDom = extractFirstBRLAmount(scopedDoc('.preco-antigo').first().text());
      const normalPriceDom = extractFirstBRLAmount(
        scopedDoc('.preco-normal .preco-atual, .preco-normal, .preco-atual').first().text(),
      );

      let pixPriceDom = 0;
      const pixContainer = scopedDoc('.condicoes-pagamento-com-desconto, .pix.destaque').first();
      const pixText = pixContainer.text().replace(/\s+/g, ' ').trim();
      if (/pix|vista/i.test(pixText)) {
        const valSpan = pixContainer.find('.valor-com-desconto').first().text();
        pixPriceDom = extractFirstBRLAmount(valSpan) || extractFirstBRLAmount(pixText);
      }

      const candidateBasePrices = [normalPriceDom, ldPrice].filter((v) => v > 0);
      const regularPrice = candidateBasePrices.length > 0 ? Math.max(...candidateBasePrices) : 0;

      const candidateFinalPrices = [pixPriceDom, normalPriceDom, ldPrice].filter((v) => v > 0);
      const finalPrice = candidateFinalPrices.length > 0 ? Math.min(...candidateFinalPrices) : 0;

      const maxOriginal = Math.max(oldPriceDom, regularPrice);
      const originalPrice = maxOriginal > finalPrice ? Number(maxOriginal.toFixed(2)) : undefined;
      const hasPixDiscount =
        pixPriceDom > 0 && /pix/i.test(pixText) && (regularPrice > pixPriceDom || oldPriceDom > pixPriceDom);

      if (!Number.isFinite(finalPrice) || finalPrice <= 0) {
        rejectData(metrics, 'sem preço válido');
        addNote(metrics, 'Produto Climba sem preço válido > 0');
        continue;
      }

      const category = inferCategory(`${name} ${storeUrl}`);
      const universe = inferUniverse(category, `${name} ${storeUrl}`, target.defaultUniverse ?? 'skate');

      collected.push({
        id: `prod-${slugify(`${brand}-${name}`)}`,
        slug: slugify(`${brand}-${name}`),
        brand,
        name,
        category,
        universe,
        imageUrl,
        description: stripHtml(typeof ld.description === 'string' ? ld.description : '') || `${name} — ${brand}.`,
        sku,
        gtin13: gtin13 && gtin13.length >= 12 ? gtin13 : undefined,
        lastVerifiedAt,
        offers: [
          {
            id: `${target.id}-cl-${slugify(sku || name)}`,
            storeName: target.name,
            storeUrl,
            price: Number(finalPrice.toFixed(2)),
            originalPrice,
            pixDiscount: hasPixDiscount || undefined,
            sizesAvailable,
            updatedAt,
            inStock: true,
          },
        ],
        priceHistory: [{ date: monthTag, price: Number(finalPrice.toFixed(2)) }],
      });
    } catch (err) {
      recordError(metrics, err, 'produto climba');
    }
    await sleep(CLIMBA_REQUEST_DELAY_MS);
  }

  return collected;
}

// --- Adapter 4: VTEX ---
async function collectVtex(target: StoreTarget, metrics: StoreMetrics): Promise<Product[]> {
  const base = target.baseUrl.replace(/\/+$/, '');
  const maxPages = Math.max(1, target.maxPages ?? 30);
  const pageSize = 50;
  const queries =
    Array.isArray(target.searchQueries) && target.searchQueries.length > 0
      ? target.searchQueries
      : [target.searchQuery ?? ''];
  const collected: Product[] = [];
  const seenProductIds = new Set<string>();
  const now = new Date();
  const updatedAt = formatNowTag(now);
  const monthTag = formatMonthTag(now);
  const lastVerifiedAt = now.toISOString();

  for (const query of queries) {
    const querySeenIds = new Set<string>();
    const searchSegment = query ? `/${encodeURIComponent(query)}` : '';
    for (let page = 0; page < maxPages; page++) {
      const url = `${base}/api/catalog_system/pub/products/search${searchSegment}?_from=${page * pageSize}&_to=${(page + 1) * pageSize - 1}`;
      let items: VtexProduct[];
      try {
        items = await fetchJson<VtexProduct[]>(url);
      } catch (err) {
        recordError(metrics, err, `vtex ${query || 'all'} p${page + 1}`);
        break;
      }
      metrics.pagesRead++;
      if (!Array.isArray(items) || items.length === 0) break;

      let newProductsOnPage = 0;

      for (const vp of items) {
        const dedupeKey = vp.productId || vp.link || vp.productName || '';
        if (!dedupeKey || querySeenIds.has(dedupeKey)) continue;
        querySeenIds.add(dedupeKey);
        newProductsOnPage++;
        if (dedupeKey && seenProductIds.has(dedupeKey)) continue;
        if (dedupeKey) seenProductIds.add(dedupeKey);

        metrics.productsFound++;
        metrics.itemsRead++;

        const name = vp.productName?.trim();
        const storeUrl = stripUrlQueryAndHash(resolveHttpsUrl(vp.link, base)) || resolveHttpsUrl(vp.link, base);
        if (!name || !storeUrl) {
          rejectData(metrics, 'VTEX sem nome ou URL');
          continue;
        }

        const brand = inferBrand(name, target, vp.brand);
        const cats = Array.isArray(vp.categories) ? vp.categories.join(' ') : '';
        const category = inferCategory(`${cats} ${name}`);
        const universe = inferUniverse(category, `${cats} ${name}`, target.defaultUniverse ?? 'skate');

        let imageUrl = '';
        const inStockSizes = new Set<string>();
        let minPrice = Infinity;
        let maxList = 0;
        let gtin13: string | undefined;
        let skuRef: string | undefined = vp.productReference?.trim() || undefined;
        let hasPixDiscount = false;

        for (const sku of vp.items ?? []) {
          if (!imageUrl && sku.images?.[0]?.imageUrl) {
            imageUrl = resolveHttpsUrl(sku.images[0].imageUrl, base);
          }
          const defaultSeller = sku.sellers?.find((s) => s.sellerDefault) ?? sku.sellers?.[0];
          const comm = defaultSeller?.commertialOffer;
          if (!comm) continue;
          const price = Number(comm.Price ?? 0);
          const listPrice = Number(comm.ListPrice ?? 0);
          const qty = Number(comm.AvailableQuantity ?? 0);
          if (comm.IsAvailable !== false && qty > 0 && price > 0) {
            const pixInstallment = comm.Installments?.find(
              (inst) => inst.PaymentSystemName && /pix/i.test(inst.PaymentSystemName) && typeof inst.Value === 'number' && inst.Value > 0,
            );
            const effectivePrice =
              pixInstallment && pixInstallment.Value && pixInstallment.Value < price
                ? pixInstallment.Value
                : price;
            if (pixInstallment && pixInstallment.Value && pixInstallment.Value < price) {
              hasPixDiscount = true;
            }
            if (effectivePrice < minPrice) minPrice = effectivePrice;
            if (listPrice > maxList) maxList = listPrice;
            if (!gtin13 && typeof sku.ean === 'string') {
              const digits = sku.ean.replace(/\D/g, '');
              if (digits.length >= 12) gtin13 = digits;
            }
            if (!skuRef && sku.itemId) {
              skuRef = sku.itemId.trim();
            }
            const norm = normalizeSize(sku.Tamanho?.[0] ?? sku.Size?.[0] ?? sku.name ?? sku.nameComplete);
            if (norm) inStockSizes.add(norm);
          }
        }

        const sizesAvailable = sortSizes(Array.from(inStockSizes));
        if (!isValidImageUrl(imageUrl) || !Number.isFinite(minPrice) || minPrice <= 0 || sizesAvailable.length === 0) {
          rejectData(metrics, 'VTEX sem imagem, preço ou tamanho em estoque');
          continue;
        }

        collected.push({
          id: `prod-${slugify(`${brand}-${name}`)}`,
          slug: slugify(`${brand}-${name}`),
          brand,
          name,
          category,
          universe,
          imageUrl,
          description: stripHtml(vp.description) || `${name} — ${brand}.`,
          sku: skuRef,
          gtin13,
          lastVerifiedAt,
          offers: [
            {
              id: `${target.id}-vtex-${vp.productId ?? slugify(name)}`,
              storeName: target.name,
              storeUrl,
              price: Number(minPrice.toFixed(2)),
              originalPrice: maxList > minPrice ? Number(maxList.toFixed(2)) : undefined,
              pixDiscount: hasPixDiscount || undefined,
              sizesAvailable,
              updatedAt,
              inStock: true,
            },
          ],
          priceHistory: [{ date: monthTag, price: Number(minPrice.toFixed(2)) }],
        });
      }

      if (newProductsOnPage === 0 || items.length < pageSize) break;
      await sleep(REQUEST_DELAY_MS);
    }
  }

  return collected;
}

// --- Adapter 5: Shopify ---
async function collectShopify(target: StoreTarget, metrics: StoreMetrics): Promise<Product[]> {
  const base = target.baseUrl.replace(/\/+$/, '');
  const maxPages = Math.max(1, target.maxPages ?? 30);
  const collected: Product[] = [];
  const seenProductIds = new Set<string>();
  const now = new Date();
  const updatedAt = formatNowTag(now);
  const monthTag = formatMonthTag(now);
  const lastVerifiedAt = now.toISOString();

  for (let page = 1; page <= maxPages; page++) {
    const url = `${base}/products.json?limit=250&page=${page}`;
    let payload: { products?: ShopifyProduct[] };
    try {
      payload = await fetchJson<{ products?: ShopifyProduct[] }>(url);
    } catch (err) {
      recordError(metrics, err, `shopify p${page}`);
      break;
    }
    const items = Array.isArray(payload?.products) ? payload.products : [];
    metrics.pagesRead++;
    if (items.length === 0) break;

    let newProductsOnPage = 0;

    for (const sp of items) {
      const productKey = String(sp.id ?? sp.handle ?? sp.title ?? '');
      if (!productKey || seenProductIds.has(productKey)) continue;
      seenProductIds.add(productKey);
      newProductsOnPage++;
      metrics.productsFound++;
      metrics.itemsRead++;
      const name = sp.title?.trim();
      const imageUrl = resolveHttpsUrl(sp.images?.[0]?.src, base);
      const storeUrl = sp.handle ? `${base}/products/${sp.handle}` : '';
      if (!name || !isValidImageUrl(imageUrl) || !isValidHttpsUrl(storeUrl)) {
        rejectData(metrics, 'Shopify sem nome, imagem ou URL válidos');
        continue;
      }

      const brand = inferBrand(name, target, sp.vendor);
      const tagsStr = Array.isArray(sp.tags) ? sp.tags.join(' ') : sp.tags ?? '';
      const category = inferCategory(`${sp.product_type ?? ''} ${name} ${tagsStr}`);
      const universe = inferUniverse(category, `${name} ${tagsStr}`, target.defaultUniverse ?? 'surf');

      const sizeIdx = (sp.options ?? []).findIndex((o) => {
        const n = normalizeText(o.name);
        return n.includes('tamanho') || n.includes('size') || n.includes('tam');
      });

      const inStockSizes = new Set<string>();
      let minPrice = Infinity;
      let maxOriginal = 0;

      for (const v of sp.variants ?? []) {
        const priceNum = parseFloat(String(v.price ?? 0));
        if (!Number.isFinite(priceNum) || priceNum <= 0) continue;
        const available =
          v.available === true &&
          (typeof v.inventory_quantity === 'number' ? v.inventory_quantity > 0 : true);
        if (!available) continue;

        if (priceNum < minPrice) minPrice = priceNum;
        const compareNum = parseFloat(String(v.compare_at_price ?? 0));
        if (Number.isFinite(compareNum) && compareNum > maxOriginal) maxOriginal = compareNum;

        const val =
          sizeIdx === 0 ? v.option1 : sizeIdx === 1 ? v.option2 : sizeIdx === 2 ? v.option3 : v.title;
        const norm = normalizeSize(val) ?? normalizeSize(v.title);
        if (norm) inStockSizes.add(norm);
      }

      const sizesAvailable = sortSizes(Array.from(inStockSizes));
      if (!Number.isFinite(minPrice) || minPrice <= 0 || sizesAvailable.length === 0) {
        rejectData(metrics, 'Shopify sem preço ou tamanho em estoque');
        continue;
      }

      collected.push({
        id: `prod-${slugify(`${brand}-${name}`)}`,
        slug: slugify(`${brand}-${name}`),
        brand,
        name,
        category,
        universe,
        imageUrl,
        description: stripHtml(sp.body_html) || `${name} — ${brand}.`,
        lastVerifiedAt,
        offers: [
          {
            id: `${target.id}-shp-${sp.id ?? slugify(name)}`,
            storeName: target.name,
            storeUrl,
            price: Number(minPrice.toFixed(2)),
            originalPrice: maxOriginal > minPrice ? Number(maxOriginal.toFixed(2)) : undefined,
            sizesAvailable,
            updatedAt,
            inStock: true,
          },
        ],
        priceHistory: [{ date: monthTag, price: Number(minPrice.toFixed(2)) }],
      });
    }

    if (newProductsOnPage === 0 || items.length < 250) break;
    await sleep(REQUEST_DELAY_MS);
  }

  return collected;
}

// --- Strict Data Guard + Cross-Store Deduplication (gtin13 -> sku -> brand+title) ---
function passesOfferGuard(offer: StoreOffer | undefined | null): offer is StoreOffer {
  if (!offer || typeof offer !== 'object') return false;
  return (
    typeof offer.storeName === 'string' &&
    offer.storeName.trim().length > 0 &&
    isValidHttpsUrl(offer.storeUrl) &&
    typeof offer.price === 'number' &&
    Number.isFinite(offer.price) &&
    offer.price > 0 &&
    offer.inStock === true &&
    Array.isArray(offer.sizesAvailable) &&
    offer.sizesAvailable.length > 0 &&
    offer.sizesAvailable.every((s) => typeof s === 'string' && s.trim().length > 0)
  );
}

function isValidProductRecord(item: unknown): item is Product {
  if (!item || typeof item !== 'object') return false;
  const p = item as Partial<Product>;
  if (!p.brand || typeof p.brand !== 'string' || !p.name || typeof p.name !== 'string') return false;
  if (!isValidImageUrl(p.imageUrl)) return false;
  if (!Array.isArray(p.offers)) return false;
  return p.offers.some(passesOfferGuard);
}

function getMergeKey(item: Product): string {
  const gtin = (item.gtin13 ?? '').replace(/\D/g, '');
  if (gtin.length >= 12) return `gtin::${gtin}`;
  const sku = normalizeText(item.sku ?? '').replace(/[^a-z0-9]/g, '');
  if (sku.length >= 5) return `sku::${normalizeText(item.brand).replace(/[^a-z0-9]/g, '')}::${sku}`;
  return `name::${normalizeProductKey(item.brand, item.name)}`;
}

function diagnoseMerges(items: Product[]) {
  const firstByKey = new Map<string, Product>();
  const summary = { bySku: 0, byName: 0, examples: [] as string[] };
  for (const item of items) {
    const key = getMergeKey(item);
    const first = firstByKey.get(key);
    if (!first) {
      firstByKey.set(key, item);
      continue;
    }
    const method = key.startsWith('sku::') ? 'SKU' : key.startsWith('name::') ? 'nome' : 'GTIN';
    if (method === 'SKU') summary.bySku++;
    if (method === 'nome') summary.byName++;
    if (summary.examples.length < 10 && method !== 'GTIN') {
      const firstStore = first.offers?.[0]?.storeName ?? 'loja desconhecida';
      const nextStore = item.offers?.[0]?.storeName ?? 'loja desconhecida';
      summary.examples.push(`${method}: "${first.name}" (${firstStore}) + "${item.name}" (${nextStore})`);
    }
  }
  return summary;
}

function mergePriceHistory(
  a: { date: string; price: number }[] | undefined,
  b: { date: string; price: number }[] | undefined,
): { date: string; price: number }[] {
  const map = new Map<string, number>();
  for (const pt of [...(a ?? []), ...(b ?? [])]) {
    if (!pt || typeof pt.date !== 'string' || typeof pt.price !== 'number' || !Number.isFinite(pt.price) || pt.price <= 0) {
      continue;
    }
    const prev = map.get(pt.date);
    if (prev === undefined || pt.price < prev) map.set(pt.date, pt.price);
  }
  return Array.from(map.entries()).map(([date, price]) => ({ date, price }));
}

function consolidateOffersByStore(offers: StoreOffer[]): StoreOffer[] {
  const offerMap = new Map<string, StoreOffer>();
  for (const o of offers) {
    if (!passesOfferGuard(o)) continue;
    const storeKey = normalizeText(o.storeName);
    if (!storeKey) continue;
    const prev = offerMap.get(storeKey);
    if (!prev) {
      offerMap.set(storeKey, o);
      continue;
    }

    const winner = o.price < prev.price ? o : prev;
    const other = winner === o ? prev : o;
    const maxOrig = Math.max(
      prev.originalPrice && prev.originalPrice > winner.price ? prev.originalPrice : 0,
      o.originalPrice && o.originalPrice > winner.price ? o.originalPrice : 0,
    );

    const pixCandidates = [prev.pixPrice, o.pixPrice].filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0 && v < winner.price,
    );
    const bestPixPrice = pixCandidates.length > 0 ? Math.min(...pixCandidates) : undefined;

    offerMap.set(storeKey, {
      ...winner,
      originalPrice: maxOrig > winner.price ? maxOrig : undefined,
      pixPrice: bestPixPrice,
      pixDiscount: Boolean(bestPixPrice) || winner.pixDiscount || other.pixDiscount || undefined,
      inStock: true,
      sizesAvailable: sortSizes(Array.from(new Set([...prev.sizesAvailable, ...o.sizesAvailable]))),
    });
  }
  return Array.from(offerMap.values());
}

function mergeAndGuard(all: Product[]): { catalog: Product[]; rejectedGlobal: Map<string, number> } {
  const grouped = new Map<string, Product>();
  const rejectedGlobal = new Map<string, number>();

  for (const rawItem of all) {
    // Normalize products from current collection and retained store snapshots alike.
    const item: Product = { ...rawItem, brand: normalizeBrandName(rawItem.brand) };
    const storeKey = normalizeText(item.offers?.[0]?.storeName ?? '');
    if (!item.brand || !item.name || !isValidImageUrl(item.imageUrl)) {
      if (storeKey) rejectedGlobal.set(storeKey, (rejectedGlobal.get(storeKey) ?? 0) + 1);
      continue;
    }
    const validOffers = consolidateOffersByStore((item.offers ?? []).filter(passesOfferGuard));
    if (validOffers.length === 0) {
      if (storeKey) rejectedGlobal.set(storeKey, (rejectedGlobal.get(storeKey) ?? 0) + 1);
      continue;
    }

    const key = getMergeKey(item);
    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, {
        ...item,
        offers: validOffers,
        priceHistory: mergePriceHistory(item.priceHistory, undefined),
      });
      continue;
    }

    const consolidatedOffers = consolidateOffersByStore([...existing.offers, ...validOffers]);

    grouped.set(key, {
      ...existing,
      sku: existing.sku ?? item.sku,
      gtin13: existing.gtin13 ?? item.gtin13,
      imageUrl: isValidImageUrl(existing.imageUrl) ? existing.imageUrl : item.imageUrl,
      lastVerifiedAt:
        (item.lastVerifiedAt ?? '') > (existing.lastVerifiedAt ?? '')
          ? item.lastVerifiedAt
          : existing.lastVerifiedAt,
      offers: consolidatedOffers,
      priceHistory: mergePriceHistory(existing.priceHistory, item.priceHistory),
    });
  }

  const catalog = ensureUniqueProductIds(
    Array.from(grouped.values())
      .map((p) => {
        const sortedOffers = p.offers.filter(passesOfferGuard).sort((a, b) => a.price - b.price);
        if (sortedOffers.length === 0 || !isValidImageUrl(p.imageUrl)) return null;
        const lowestPrice = sortedOffers[0].price;
        const maxOrig = Math.max(
          0,
          ...sortedOffers.map((o) => (o.originalPrice && o.originalPrice > o.price ? o.originalPrice : 0)),
        );
        const discountPercent =
          maxOrig > lowestPrice ? Math.round(((maxOrig - lowestPrice) / maxOrig) * 100) : undefined;
        const storeCount = new Set(sortedOffers.map((o) => normalizeText(o.storeName))).size;
        const taxonomy = classifyTaxonomy(p.name, p.category, sortedOffers[0]?.storeUrl ?? '');
        const gender = classifyProductGender(p.name, p.description);
        return {
          ...p,
          category: mapSubcategoryToLegacyCategory(taxonomy.subcategory),
          department: taxonomy.department,
          subcategory: taxonomy.subcategory,
          ...(gender ? { gender } : {}),
          offers: sortedOffers,
          lowestPrice,
          discountPercent,
          badge: storeCount >= 2 ? `Em ${storeCount} lojas` : 'EM ESTOQUE',
        } as Product;
      })
      .filter((p): p is Product => p !== null),
  );

  return { catalog, rejectedGlobal };
}

function sanitizeIdToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function ensureUniqueProductIds<
  T extends { id: string; gtin13?: string; sku?: string; offers: Array<{ storeUrl: string }> },
>(products: T[]): T[] {
  const counts = new Map<string, number>();
  for (const product of products) {
    counts.set(product.id, (counts.get(product.id) ?? 0) + 1);
  }

  const usedIds = new Set<string>();
  for (const product of products) {
    if ((counts.get(product.id) ?? 0) === 1) {
      usedIds.add(product.id);
    }
  }

  return products.map((product) => {
    if ((counts.get(product.id) ?? 0) === 1) {
      return product;
    }

    const gtinDigits = product.gtin13 ? product.gtin13.replace(/\D/g, '') : '';
    const skuToken = product.sku ? sanitizeIdToken(product.sku) : '';
    const urlTail = (() => {
      const firstUrl = product.offers[0]?.storeUrl;
      if (!firstUrl) return '';
      try {
        const segments = new URL(firstUrl).pathname.split('/').filter(Boolean);
        return sanitizeIdToken(segments[segments.length - 1] ?? '');
      } catch {
        return '';
      }
    })();

    const candidates: string[] = [];
    if (gtinDigits.length >= 6) candidates.push(`${product.id}-${gtinDigits.slice(-6)}`);
    if (gtinDigits) candidates.push(`${product.id}-${gtinDigits}`);
    if (skuToken) candidates.push(`${product.id}-${skuToken}`);
    if (urlTail) candidates.push(`${product.id}-${urlTail}`);

    let uniqueId = candidates.find((candidate) => !usedIds.has(candidate));
    if (!uniqueId) {
      let counter = 2;
      while (usedIds.has(`${product.id}-${counter}`)) {
        counter += 1;
      }
      uniqueId = `${product.id}-${counter}`;
    }

    usedIds.add(uniqueId);
    return uniqueId === product.id ? product : { ...product, id: uniqueId };
  });
}

async function loadExistingSnapshotByStore(catalogPath: string): Promise<{
  rawCatalog: Product[];
  byStore: Map<string, Product[]>;
}> {
  const byStore = new Map<string, Product[]>();
  let parsed: unknown;
  try {
    const content = await readFile(catalogPath, 'utf8');
    parsed = JSON.parse(content);
  } catch {
    return { rawCatalog: [], byStore };
  }

  if (!Array.isArray(parsed)) {
    return { rawCatalog: [], byStore };
  }

  const rawCatalog: Product[] = [];
  for (const entry of parsed) {
    if (!isValidProductRecord(entry)) continue;
    const validOffers = entry.offers.filter(passesOfferGuard);
    if (validOffers.length === 0) continue;
    rawCatalog.push({ ...entry, offers: validOffers });

    for (const offer of validOffers) {
      const sKey = normalizeText(offer.storeName);
      const list = byStore.get(sKey) ?? [];
      list.push({
        ...entry,
        offers: [offer],
      });
      byStore.set(sKey, list);
    }
  }

  return { rawCatalog, byStore };
}

async function writeJsonAtomic(filePath: string, payload: unknown): Promise<void> {
  const serialized = `${JSON.stringify(payload, null, 2)}\n`;
  // Validate serialized JSON before touching filesystem
  const reparsed = JSON.parse(serialized) as unknown;
  if (!Array.isArray(reparsed)) {
    throw new Error(`Validação falhou antes da gravação em ${filePath}: payload não é um array.`);
  }
  const tmpPath = `${filePath}.tmp`;
  await mkdir(path.dirname(filePath), { recursive: true });
  try {
    await writeFile(tmpPath, serialized, 'utf8');
    await rename(tmpPath, filePath);
  } catch (err) {
    await unlink(tmpPath).catch(() => {});
    throw err;
  }
}

function getArgValue(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return undefined;
  return process.argv[idx + 1];
}

async function main() {
  const runStartedAt = Date.now();
  const dryRun = process.argv.includes('--dry-run');
  const configPath = path.resolve(getArgValue('--config') ?? 'scripts/stores.config.json');
  const outPath = path.resolve(getArgValue('--out') ?? 'public/catalog.json');
  const backupPath = path.resolve(getArgValue('--backup') ?? DEFAULT_BACKUP_PATH);

  const rawConfig = await readFile(configPath, 'utf8');
  const stores = JSON.parse(rawConfig) as StoreTarget[];
  const enabledStores = stores.filter((s) => s.enabled && isValidHttpsUrl(s.baseUrl));

  // Read existing catalog snapshot (read-only in --dry-run)
  const existingSnapshot = await loadExistingSnapshotByStore(outPath);

  if (!dryRun && existingSnapshot.rawCatalog.length > 0) {
    await writeJsonAtomic(backupPath, existingSnapshot.rawCatalog);
    console.log(`[HAZE collector] Backup salvo em ${backupPath} (${existingSnapshot.rawCatalog.length} produtos válidos).`);
  }

  const combinedForMerge: Product[] = [];
  const report: StoreMetrics[] = [];
  const allFreshItems: Product[] = [];

  for (const store of enabledStores) {
    const metrics = createMetrics(store);
    console.log(`[HAZE collector] ${store.name} (${store.platform}) — ${store.baseUrl}`);

    let items: Product[] = [];
    try {
      if (store.platform === 'nuvemshop') {
        items = await collectNuvemshop(store, metrics);
      } else if (store.platform === 'climba') {
        items = await collectClimba(store, metrics);
      } else if (store.platform === 'universal-jsonld') {
        items = await collectUniversalJsonLd(store, metrics);
      } else if (store.platform === 'vtex') {
        items = await collectVtex(store, metrics);
      } else if (store.platform === 'shopify') {
        items = await collectShopify(store, metrics);
      }
    } catch (err) {
      recordError(metrics, err, 'falha geral do adaptador');
    }

    metrics.extracted = items.length;
    allFreshItems.push(...items);
    const mergeDiagnostics = diagnoseMerges(items);
    metrics.mergedBySku = mergeDiagnostics.bySku;
    metrics.mergedByName = mergeDiagnostics.byName;
    metrics.mergeExamples = mergeDiagnostics.examples;

    // Validate this store's fresh batch individually through the Data Guard
    const storeCheck = mergeAndGuard(items);
    const storeGlobalRejected = storeCheck.rejectedGlobal.get(metrics.storeKey) ?? 0;
    metrics.rejectedDataGuard += storeGlobalRejected;
    metrics.approved = items.length - storeGlobalRejected;

    const previousStoreRecords = existingSnapshot.byStore.get(metrics.storeKey) ?? [];
    const shouldRetainSnapshot =
      previousStoreRecords.length > 0 &&
      (metrics.approved === 0 || (metrics.extracted > 0 && metrics.approved === 0));

    if (shouldRetainSnapshot) {
      combinedForMerge.push(...previousStoreRecords);
      metrics.retainedFromSnapshot = previousStoreRecords.length;
      metrics.brandCounts = countProductsByBrand(previousStoreRecords);
      metrics.status = 'retained_snapshot';
      addNote(
        metrics,
        metrics.extracted > 0
          ? `100% descartado pelo Data Guard — ${previousStoreRecords.length} ofertas anteriores preservadas`
          : `Coleta vazia/falha — ${previousStoreRecords.length} ofertas anteriores preservadas`,
      );
      console.warn(`  -> ALERTA: ${metrics.notes[metrics.notes.length - 1]}`);
    } else {
      combinedForMerge.push(...items);
      metrics.brandCounts = countProductsByBrand(storeCheck.catalog);
      if (metrics.approved === 0) {
        if (metrics.connectionErrors > 0 || metrics.httpErrors > 0 || metrics.parseErrors > 0) {
          metrics.status = 'failed';
        } else {
          metrics.status = 'empty';
        }
      } else if (metrics.connectionErrors > 0 || metrics.httpErrors > 0 || metrics.parseErrors > 0) {
        metrics.status = 'partial_errors';
      } else {
        metrics.status = 'ok';
      }
    }

    console.log(
      `  -> páginas=${metrics.pagesRead} | produtos encontrados=${metrics.productsFound} | páginas de produto=${metrics.productPagesRead} | registros lidos=${metrics.itemsRead} | extraídos=${metrics.extracted} | rejeitados=${metrics.rejectedDataGuard} | aprovados=${metrics.approved} | retidos=${metrics.retainedFromSnapshot} | status=${metrics.status}`,
    );
    report.push(metrics);
  }

  const { catalog: finalCatalog } = mergeAndGuard(combinedForMerge);

  // Double-check every single final record before writing
  const finalInvalid = finalCatalog.filter((p) => !isValidProductRecord(p)).length;
  if (finalInvalid > 0) {
    throw new Error(`Integridade violada: ${finalInvalid} produtos inválidos detectados após Data Guard final.`);
  }

  console.log('\n--- RELATÓRIO DETALHADO DE COLETA POR LOJA ---');
  for (const row of report) {
    const errSummary = `conn=${row.connectionErrors} http=${row.httpErrors} parse=${row.parseErrors}`;
    console.log(
      `- ${row.store} [${row.platform}] | status=${row.status} | páginas=${row.pagesRead} | produtos encontrados=${row.productsFound} | páginas de produto=${row.productPagesRead} | registros lidos=${row.itemsRead} | extraídos=${row.extracted} | rejeitados=${row.rejectedDataGuard} | aprovados=${row.approved} | retidos=${row.retainedFromSnapshot} | erros(${errSummary})`,
    );
    console.log(
      `  juntados na coleta: por SKU=${row.mergedBySku} | por nome=${row.mergedByName}`,
    );
    if (Object.keys(row.rejectionReasons).length > 0) {
      console.log(
        `  motivos de rejeição: ${Object.entries(row.rejectionReasons)
          .map(([reason, count]) => `${reason}=${count}`)
          .join(' | ')}`,
      );
    }
    if (row.failedPages.length > 0) {
      console.log(`  páginas/etapas com falha (coleta incompleta): ${row.failedPages.join(' | ')}`);
    }
    if (row.notes.length > 0) {
      console.log(`  notas: ${row.notes.join('; ')}`);
    }
    console.log(
      `  marcas (produtos únicos na loja): ${Object.entries(row.brandCounts)
        .map(([brand, count]) => `${brand}=${count}`)
        .join(' | ') || 'nenhum'}`,
    );
  }
  const totalMergeDiagnostics = diagnoseMerges(allFreshItems);
  console.log(
    `JUNTAS NA COLETA ATUAL: por SKU=${totalMergeDiagnostics.bySku} | por nome=${totalMergeDiagnostics.byName}`,
  );
  console.log('10 exemplos de itens juntados por nome/SKU:');
  for (const example of totalMergeDiagnostics.examples) console.log(`  - ${example}`);
  if (totalMergeDiagnostics.examples.length === 0) console.log('  nenhum nesta coleta');
  console.log(`TOTAL FINAL APÓS DEDUPLICAÇÃO E DATA GUARD: ${finalCatalog.length} produtos.`);
  console.log(
    `TOTAL POR MARCA (catálogo deduplicado): ${Object.entries(countProductsByBrand(finalCatalog))
      .map(([brand, count]) => `${brand}=${count}`)
      .join(' | ') || 'nenhum'}`,
  );

  if (!dryRun) {
    await writeJsonAtomic(outPath, finalCatalog);
    console.log(`Gravado atomicamente em ${outPath}`);
  } else {
    console.log('(Modo --dry-run: nenhum arquivo, backup, snapshot ou catálogo foi modificado.)');
  }
  const currentCatalogContent = await readFile(outPath, 'utf8').catch(() => '');
  const projectedCatalogBytes = Buffer.byteLength(`${JSON.stringify(finalCatalog, null, 2)}\n`, 'utf8');
  console.log(
    `Tamanho do catalog.json: ${dryRun ? `atual=${Buffer.byteLength(currentCatalogContent, 'utf8')} bytes | projetado=${projectedCatalogBytes} bytes` : `novo=${projectedCatalogBytes} bytes`}`,
  );
  const elapsedSeconds = Math.floor((Date.now() - runStartedAt) / 1000);
  console.log(`Tempo total da coleta: ${Math.floor(elapsedSeconds / 60)}m ${String(elapsedSeconds % 60).padStart(2, '0')}s`);
}

main().catch((err) => {
  console.error('[HAZE collector] Erro fatal:', err);
  process.exitCode = 1;
});
