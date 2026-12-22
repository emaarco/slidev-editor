import { containsTemplateSyntax, toVisibleText } from '../../shared/visibleText.ts'
import type { SourceRange } from './MarkdownBody.ts'
import { decodeEntities } from './renderedText.ts'
import type { SourceSegment } from './SourceSegment.ts'
import { type TextOccurrence, UnsafeEditError } from './TextOccurrence.ts'

const TAG = /<(\/?)([A-Za-z][\w.:-]*)((?:\s(?:[^<>"']|"[^"]*"|'[^']*')*)?)\/?>/g
const ATTRIBUTE = /(\s)([^\s=/>"']+)\s*=\s*("([^"]*)"|'([^']*)')/g
/** Attributes that never hold text a reader sees on the slide. */
const NON_TEXT_ATTRIBUTES: ReadonlySet<string> = new Set([
  'class',
  'style',
  'id',
  'src',
  'href',
  'ref',
  'key',
  'is',
  'slot',
  'lang',
  'type',
  'target',
  'rel',
  'for',
  'width',
  'height',
  'pos',
  'name',
  'layout',
  'transition',
  'at',
])
const RAW_TEXT_TAGS: ReadonlySet<string> = new Set(['script', 'style', 'template'])

/**
 * Text written as HTML or Vue markup in a slide: a static attribute such as `<Card title="…">` or text between
 * tags such as `<span>…</span>`. Bound attributes (`:title="…"`) are expressions and are never offered.
 */
export class HtmlLiterals {
  constructor(
    private readonly segment: SourceSegment,
    private readonly codeRanges: readonly SourceRange[],
  ) {}

  occurrencesOf(visibleText: string): TextOccurrence[] {
    const source = this.maskedSource()
    const occurrences: TextOccurrence[] = []
    let previousTag: { end: number; name: string; closing: boolean } | null = null
    for (const tag of source.matchAll(TAG)) {
      const tagStart = tag.index
      const [, closing, name, attributes] = tag as unknown as [string, string, string, string]
      if (previousTag && !(RAW_TEXT_TAGS.has(previousTag.name.toLowerCase()) && !previousTag.closing)) {
        occurrences.push(...this.textBetween({ start: previousTag.end, end: tagStart }, visibleText))
      }
      if (!closing) occurrences.push(...this.attributesOf(tagStart + 1 + name.length, attributes, visibleText))
      previousTag = { end: tagStart + tag[0].length, name, closing: closing === '/' }
    }
    return occurrences
  }

  private textBetween({ start, end }: SourceRange, visibleText: string): TextOccurrence[] {
    const raw = this.segment.text.slice(start, end)
    if (raw.trim() === '' || toVisibleText(decodeEntities(raw)) !== visibleText) return []
    const leading = raw.length - raw.trimStart().length
    const trailing = raw.length - raw.trimEnd().length
    return [new HtmlTextOccurrence(this.segment, start + leading, end - trailing)]
  }

  /** The attributes showing `visibleText` among `attributes`, a tag's source from `offset` on. */
  private attributesOf(offset: number, attributes: string, visibleText: string): TextOccurrence[] {
    const occurrences: TextOccurrence[] = []
    for (const attribute of attributes.matchAll(ATTRIBUTE)) {
      const [, , name, quoted, doubleValue, singleValue] = attribute as unknown as [
        string,
        string,
        string,
        string,
        string | undefined,
        string | undefined,
      ]
      if (/^[:@#]|^v-/.test(name) || NON_TEXT_ATTRIBUTES.has(name.toLowerCase())) continue
      const value = doubleValue ?? singleValue ?? ''
      if (toVisibleText(decodeEntities(value)) !== visibleText) continue
      const valueStart = offset + attribute.index + attribute[0].length - quoted.length + 1
      const range = { start: valueStart, end: valueStart + value.length }
      occurrences.push(
        new HtmlAttributeOccurrence(this.segment, range, { name, quote: quoted.startsWith('"') ? '"' : "'" }),
      )
    }
    return occurrences
  }

  /** The segment with code and HTML comments blanked out (same length), so their contents are never matched. */
  private maskedSource(): string {
    const characters = this.segment.text.split('')
    const blank = (start: number, end: number): void => {
      for (let index = start; index < end; index++) if (characters[index] !== '\n') characters[index] = ' '
    }
    for (const range of this.codeRanges) blank(range.start, range.end)
    for (const match of characters.join('').matchAll(/<!--[\s\S]*?-->|(`+)[\s\S]*?[^`]\1(?!`)/g))
      blank(match.index, match.index + match[0].length)
    return characters.join('')
  }
}

function escapeHtmlText(text: string): string {
  if (containsTemplateSyntax(text)) throw new UnsafeEditError('`{{` and `}}` would be read as Vue code.')
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

class HtmlTextOccurrence implements TextOccurrence {
  readonly kind = 'text in HTML'

  constructor(
    readonly segment: SourceSegment,
    readonly start: number,
    readonly end: number,
  ) {}

  rewrite(_oldText: string, newText: string): string {
    return this.segment.withReplacement(this.start, this.end, escapeHtmlText(newText))
  }
}

class HtmlAttributeOccurrence implements TextOccurrence {
  readonly start: number
  readonly end: number
  readonly kind: string
  private readonly quote: '"' | "'"

  constructor(
    readonly segment: SourceSegment,
    range: SourceRange,
    attribute: { readonly name: string; readonly quote: '"' | "'" },
  ) {
    this.start = range.start
    this.end = range.end
    this.kind = `attribute \`${attribute.name}\``
    this.quote = attribute.quote
  }

  rewrite(_oldText: string, newText: string): string {
    const escaped = escapeHtmlText(newText).replace(
      this.quote === '"' ? /"/g : /'/g,
      this.quote === '"' ? '&quot;' : '&#39;',
    )
    return this.segment.withReplacement(this.start, this.end, escaped)
  }
}
