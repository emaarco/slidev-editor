const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  copy: '©',
  reg: '®',
  trade: '™',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  laquo: '«',
  raquo: '»',
  bdquo: '„',
  ldquo: '“',
  rdquo: '”',
  lsquo: '‘',
  rsquo: '’',
  sbquo: '‚',
  euro: '€',
  middot: '·',
  times: '×',
  rarr: '→',
  larr: '←',
}

export const ENTITY_PATTERN = /^&(#\d{1,7}|#[xX][\da-fA-F]{1,6}|[A-Za-z][A-Za-z\d]{1,31});/

/** The character an HTML entity stands for, or null for an entity this module does not know. */
export function decodeEntity(entity: string): string | null {
  const body = entity.slice(1, -1)
  if (body.startsWith('#x') || body.startsWith('#X')) return safeCodePoint(Number.parseInt(body.slice(2), 16))
  if (body.startsWith('#')) return safeCodePoint(Number.parseInt(body.slice(1), 10))
  return NAMED_ENTITIES[body] ?? null
}

function safeCodePoint(codePoint: number): string | null {
  if (!Number.isFinite(codePoint) || codePoint <= 0 || codePoint > 0x10ffff) return null
  return String.fromCodePoint(codePoint)
}

/** Decodes the entities this module knows and leaves the rest untouched. */
export function decodeEntities(text: string): string {
  return text.replace(
    /&(#\d{1,7}|#[xX][\da-fA-F]{1,6}|[A-Za-z][A-Za-z\d]{1,31});/g,
    (entity) => decodeEntity(entity) ?? entity,
  )
}

/** The text a browser shows for rendered HTML: tags and comments dropped, entities decoded. */
export function htmlToText(html: string): string {
  return decodeEntities(html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ''))
}
