/**
 * HAZE — Módulo de descoberta automática de lojas (`scripts/discover.ts`)
 *
 * Usa `process.env.SEARCH_API_KEY` (compatível com Serper.dev / Google Search JSON)
 * para descobrir e-commerces brasileiros legítimos que vendam as marcas-alvo,
 * filtra marketplaces abertos/redes sociais, verifica resposta HTTP 200 na raiz
 * e adiciona novos domínios ao `scripts/stores.config.json` com `platform: "universal-jsonld"`.
 *
 * Se `SEARCH_API_KEY` não estiver definida, encerra graciosamente sem quebrar o pipeline.
 */

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

interface StoreConfigEntry {
  id: string;
  name: string;
  brandHint?: string;
  platform: 'universal-jsonld' | 'nuvemshop' | 'vtex' | 'shopify';
  baseUrl: string;
  enabled: boolean;
  maxPages?: number;
  maxProductUrls?: number;
  defaultUniverse?: 'skate' | 'surf' | 'stoner-vintage';
  discoveredAt?: string;
}

interface SerperOrganicResult {
  link?: string;
  title?: string;
}

const TARGET_BRANDS = [
  'Lost',
  'MCD',
  'Quiksilver',
  'Rip Curl',
  'Oakley',
  'RVCA',
  'Hang Loose',
  'Okdok',
  'Hurley',
  'Volcom',
];

const BLOCKED_DOMAINS = [
  'mercadolivre.com.br',
  'mercadolivre.com',
  'shopee.com.br',
  'aliexpress.com',
  'elo7.com.br',
  'enjoei.com.br',
  'instagram.com',
  'facebook.com',
  'pinterest.com',
  'youtube.com',
  'tiktok.com',
  'twitter.com',
  'x.com',
  'olx.com.br',
  'reclameaqui.com.br',
  'wikipedia.org',
  'amazon.com.br',
  'shein.com',
  'magazineluiza.com.br',
  'americanas.com.br',
  'submarino.com.br',
  'casasbahia.com.br',
];

const REQUEST_TIMEOUT_MS = 10000;
const REQUEST_DELAY_MS = 600;
const USER_AGENT =
  'Mozilla/5.0 (compatible; HAZE-Store-Discovery/1.0; +public-catalog-feed)';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractRootDomain(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (!host || !host.includes('.')) return null;
    if (BLOCKED_DOMAINS.some((b) => host === b || host.endsWith(`.${b}`))) {
      return null;
    }
    return `https://${host}`;
  } catch {
    return null;
  }
}

function hostKey(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function domainToDisplayName(rootUrl: string): string {
  const host = hostKey(rootUrl);
  const base = host.split('.')[0] || host;
  return base
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function domainToId(rootUrl: string): string {
  return hostKey(rootUrl).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

async function checkHttp200(rootUrl: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(rootUrl, {
      method: 'GET',
      redirect: 'follow',
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
      signal: controller.signal,
    });
    return res.status === 200;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function buildQueries(): string[] {
  return [
    '"bermuda lost" "comprar" site:.com.br',
    '"camiseta mcd" "tamanho" site:.com.br',
    '"boardshort" "lost" site:.com.br',
    '"camiseta" "quiksilver" "comprar" site:.com.br',
    '"boardshort" "rip curl" "comprar" site:.com.br',
    '"camiseta" "rvca" "comprar" site:.com.br',
    '"moletom" "oakley" "comprar" site:.com.br',
    '"bermuda" "hang loose" "comprar" site:.com.br',
  ];
}

async function searchSerper(query: string, apiKey: string): Promise<SerperOrganicResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: {
        'X-API-KEY': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ q: query, gl: 'br', hl: 'pt-br', num: 10 }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = (await res.json()) as { organic?: SerperOrganicResult[] };
    return Array.isArray(json.organic) ? json.organic : [];
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const apiKey = process.env.SEARCH_API_KEY?.trim();
  if (!apiKey) {
    console.log(
      '[HAZE discover] SEARCH_API_KEY não definida no ambiente. Descoberta automática ignorada sem erro.',
    );
    return;
  }

  const configPath = path.resolve('scripts/stores.config.json');
  const raw = await readFile(configPath, 'utf8');
  const stores = JSON.parse(raw) as StoreConfigEntry[];
  const existingHosts = new Set(stores.map((s) => hostKey(s.baseUrl)));

  const candidateRoots = new Set<string>();
  const queries = buildQueries();

  console.log(
    `[HAZE discover] Buscando lojas para marcas: ${TARGET_BRANDS.join(', ')} (${queries.length} queries)...`,
  );

  for (const q of queries) {
    try {
      const results = await searchSerper(q, apiKey);
      for (const r of results) {
        if (!r.link) continue;
        const root = extractRootDomain(r.link);
        if (!root) continue;
        const key = hostKey(root);
        if (!existingHosts.has(key)) {
          candidateRoots.add(root);
        }
      }
    } catch (err) {
      console.warn(
        `  -> Erro na query "${q}": ${err instanceof Error ? err.message : err}`,
      );
    }
    await sleep(REQUEST_DELAY_MS);
  }

  console.log(`[HAZE discover] Domínios candidatos novos encontrados: ${candidateRoots.size}`);

  let added = 0;
  for (const root of candidateRoots) {
    const ok = await checkHttp200(root);
    if (!ok) {
      console.log(`  -> Ignorado (não respondeu HTTP 200): ${root}`);
      continue;
    }

    const entry: StoreConfigEntry = {
      id: domainToId(root),
      name: domainToDisplayName(root),
      platform: 'universal-jsonld',
      baseUrl: root,
      enabled: true,
      maxProductUrls: 40,
      defaultUniverse: 'surf',
      discoveredAt: new Date().toISOString(),
    };
    stores.push(entry);
    existingHosts.add(hostKey(root));
    added++;
    console.log(`  -> Nova loja adicionada: ${entry.name} (${root})`);
  }

  if (added > 0) {
    await writeFile(configPath, `${JSON.stringify(stores, null, 2)}\n`, 'utf8');
    console.log(`[HAZE discover] ${added} novas lojas gravadas em ${configPath}.`);
  } else {
    console.log('[HAZE discover] Nenhuma nova loja válida adicionada.');
  }
}

main().catch((err) => {
  console.error('[HAZE discover] Erro:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
