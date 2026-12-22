/**
 * The served path for an asset URL as a component prop holds it: root-relative stays, deck-relative gets the deck's
 * base, a same-origin absolute URL becomes its path. Anything from another origin is not a deck file: null.
 */
export function resolveAssetUrl(
  url: string,
  base: string = import.meta.env.BASE_URL,
  origin: string = location.origin,
): string | null {
  const trimmed = url.trim()
  if (trimmed === '' || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) return null
  if (/^[a-z][a-z\d+.-]*:/i.test(trimmed) || trimmed.startsWith('//')) return sameOriginPath(trimmed, origin)
  const path = trimmed.replace(/[?#].*$/s, '')
  if (path.startsWith('/')) return path
  return `${base.endsWith('/') ? base : `${base}/`}${path.replace(/^\.\//, '')}`
}

function sameOriginPath(url: string, origin: string): string | null {
  try {
    const parsed = new URL(url, origin)
    return parsed.origin === origin ? parsed.pathname : null
  } catch {
    return null
  }
}
