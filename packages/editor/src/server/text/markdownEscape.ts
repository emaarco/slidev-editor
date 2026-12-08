const ALWAYS_ESCAPED = /[\\`*_[\]<~|${}]/g
const LINE_START_MARKER = /^(\s*)([#>+-]|\d+[.)])/

/**
 * Plain text as Markdown inline source that renders exactly that text. Only characters that could start syntax are
 * escaped, so the source stays readable.
 */
export function escapeMarkdownText(text: string, atLineStart: boolean): string {
  let escaped = text.replace(ALWAYS_ESCAPED, (char) => `\\${char}`).replace(/&(?=#?[A-Za-z\d]+;)/g, '&amp;')
  if (atLineStart) {
    escaped = escaped.replace(LINE_START_MARKER, (_match, indent: string, marker: string) =>
      /^\d/.test(marker) ? `${indent}${marker.slice(0, -1)}\\${marker.slice(-1)}` : `${indent}\\${marker}`,
    )
  }
  return escaped
}
