const namedEntityFallback: Record<string, string> = {
  amp: '&', apos: "'", gt: '>', lt: '<', quot: '"', nbsp: '\u00a0',
  aacute: '\u00e1', Aacute: '\u00c1', agrave: '\u00e0', Agrave: '\u00c0',
  acirc: '\u00e2', Acirc: '\u00c2', atilde: '\u00e3', Atilde: '\u00c3',
  eacute: '\u00e9', Eacute: '\u00c9', ecirc: '\u00ea', Ecirc: '\u00ca',
  iacute: '\u00ed', Iacute: '\u00cd', oacute: '\u00f3', Oacute: '\u00d3',
  ocirc: '\u00f4', Ocirc: '\u00d4', otilde: '\u00f5', Otilde: '\u00d5',
  uacute: '\u00fa', Uacute: '\u00da', ccedil: '\u00e7', Ccedil: '\u00c7',
};

/** Decode scraper-provided HTML entities while keeping the result as plain text. */
export function decodeHtmlEntities(value: string): string {
  if (!value || !value.includes('&')) return value;

  if (typeof document !== 'undefined') {
    const decoder = document.createElement('textarea');
    decoder.innerHTML = value;
    return decoder.value;
  }

  return value.replace(/&(#(?:x[\da-f]+|\d+)|[a-z][\da-z]+);/gi, (entity, code: string) => {
    if (code[0] === '#') {
      const numeric = code[1]?.toLowerCase() === 'x'
        ? Number.parseInt(code.slice(2), 16)
        : Number.parseInt(code.slice(1), 10);
      return Number.isFinite(numeric) && numeric >= 0 && numeric <= 0x10ffff
        ? String.fromCodePoint(numeric)
        : entity;
    }
    return namedEntityFallback[code] ?? entity;
  });
}
