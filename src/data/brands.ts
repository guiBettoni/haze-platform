const BRAND_DOMAINS: Record<string, string> = {
  adidas: 'adidas.com',
  billabong: 'billabong.com.br',
  element: 'elementbrand.com.br',
  'hang loose': 'hangloose.com.br',
  hurley: 'hurley.com.br',
  lost: 'lost.com.br',
  mcd: 'mcdbrasil.com',
  nike: 'nike.com',
  oakley: 'oakley.com',
  okdok: 'okdok.com.br',
  quiksilver: 'quiksilver.com.br',
  'rip curl': 'ripcurl.com.br',
  rvca: 'rvca.com.br',
  rusty: 'rusty.com.br',
  starter: 'starter.com.br',
  vans: 'vans.com.br',
  volcom: 'volcom.com.br',
  'volcom stone': 'volcom.com.br',
};

function normalizeBrandName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function getBrandSlug(name: string): string {
  return normalizeBrandName(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function getBrandLogoSources(name: string): string[] {
  const normalized = normalizeBrandName(name);
  const slug = getBrandSlug(name);
  const domain = BRAND_DOMAINS[normalized];
  const sources = [`/brands/${slug}.svg`, `/brands/${slug}.png`];

  if (domain) {
    const favicon = new URL('https://www.google.com/s2/favicons');
    favicon.searchParams.set('domain_url', domain);
    favicon.searchParams.set('sz', '128');
    sources.push(favicon.toString());
  }

  return sources;
}
