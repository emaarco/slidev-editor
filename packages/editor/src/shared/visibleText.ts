/**
 * Text as a reader sees it: every run of whitespace (including non-breaking spaces and line breaks) is one space,
 * with none at either end. Client and server compare text in this form, so a soft line break in the Markdown and
 * the space the browser shows for it count as the same text.
 */
export function toVisibleText(text: string): string {
  return text.replace(/[\s ]+/g, ' ').trim()
}

/** Text the deck compiles as Vue interpolation; writing it would turn typed characters into code. */
export function containsTemplateSyntax(text: string): boolean {
  return text.includes('{{') || text.includes('}}')
}
