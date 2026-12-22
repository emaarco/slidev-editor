import { ENTITY_PATTERN, decodeEntity } from './renderedText.ts'

/** One piece of inline Markdown source and the visible character it renders, if any. */
export interface SourceUnit {
  readonly start: number
  readonly end: number
  /** The character a reader sees, or null for pure markup such as a link destination. */
  readonly visible: string | null
  /** Markup that may also be literal text (`*`, `_`, `~`, `[`, `]`): skipped when the visible text does not have it. */
  readonly optional: boolean
  readonly inCode: boolean
}

const OPTIONAL_MARKUP = '*_~[]'
const ESCAPABLE = /[!-/:-@[-`{-~]/
const HTML_TAG = /^(?:<!--[\s\S]*?-->|<\/?[A-Za-z][\w:-]*(?:\s[^<>]*)?\/?>)/
const AUTOLINK = /^<([A-Za-z][A-Za-z\d+.-]{1,31}:[^<>\s]*|[\w.!#$%&'*+/=?^`{|}~-]+@[\w-]+(?:\.[\w-]+)*)>/

/**
 * Splits the inline source of one Markdown block into units, in source order. Each reader method consumes one
 * construct at the current position, or nothing and returns false.
 */
export class InlineMarkdownTokenizer {
  private readonly units: SourceUnit[] = []
  private index = 0

  constructor(private readonly source: string) {}

  tokenize(): readonly SourceUnit[] {
    while (this.index < this.source.length) {
      const consumed =
        this.readEscape() ||
        this.readBackticks() ||
        this.readAutolink() ||
        this.readHtmlTag() ||
        this.readEntity() ||
        this.readImage() ||
        this.readLinkDestination() ||
        this.readOptionalMarkup()
      if (!consumed) this.readCharacter()
    }
    return this.units
  }

  private readEscape(): boolean {
    if (this.source[this.index] !== '\\') return false
    const next = this.source.charAt(this.index + 1)
    if (next !== '\n' && !ESCAPABLE.test(next)) return false
    this.addText(this.index + 2, next)
    return true
  }

  private readBackticks(): boolean {
    const length = this.backtickRunAt(this.index)
    if (length === 0) return false
    const close = this.findClosingBackticks(this.index + length, length)
    if (close === -1) {
      this.addCharactersUpTo(this.index + length)
      return true
    }
    this.addMarkup(this.index + length)
    this.addCharactersUpTo(close, true)
    this.addMarkup(close + length)
    return true
  }

  private readAutolink(): boolean {
    const autolink = AUTOLINK.exec(this.rest())
    if (!autolink) return false
    const end = this.index + autolink[0].length
    this.addMarkup(this.index + 1)
    this.addCharactersUpTo(end - 1)
    this.addMarkup(end)
    return true
  }

  private readHtmlTag(): boolean {
    const tag = HTML_TAG.exec(this.rest())
    if (!tag) return false
    this.addMarkup(this.index + tag[0].length)
    return true
  }

  private readEntity(): boolean {
    const entity = ENTITY_PATTERN.exec(this.rest())
    const decoded = entity ? decodeEntity(entity[0]) : null
    if (!entity || decoded === null || Array.from(decoded).length !== 1) return false
    this.addText(this.index + entity[0].length, decoded)
    return true
  }

  private readImage(): boolean {
    if (!this.source.startsWith('![', this.index)) return false
    return this.readMarkupUpTo(this.findLinkEnd(this.index + 1))
  }

  /** The `](destination)` or `][ref]` that ends a link's label. */
  private readLinkDestination(): boolean {
    if (this.source[this.index] !== ']' || !this.opensDestination(this.index + 1)) return false
    return this.readMarkupUpTo(this.findBalancedEnd(this.index + 1))
  }

  private readMarkupUpTo(end: number): boolean {
    if (end === -1) return false
    this.addMarkup(end)
    return true
  }

  private readOptionalMarkup(): boolean {
    const char = this.source.charAt(this.index)
    if (!OPTIONAL_MARKUP.includes(char)) return false
    this.add({ end: this.index + 1, visible: char, optional: true, inCode: false })
    return true
  }

  private readCharacter(): void {
    const [character = ''] = this.source.slice(this.index, this.index + 2)
    this.addText(this.index + character.length, character)
  }

  private addCharactersUpTo(end: number, inCode = false): void {
    while (this.index < end) this.addText(this.index + 1, this.source.charAt(this.index), inCode)
  }

  private addText(end: number, char: string, inCode = false): void {
    this.add({ end, visible: /[\s ]/.test(char) ? ' ' : char, optional: false, inCode })
  }

  private addMarkup(end: number): void {
    this.add({ end, visible: null, optional: false, inCode: false })
  }

  /** Adds the unit from the current position to its `end` and moves on to there. */
  private add(unit: Omit<SourceUnit, 'start'>): void {
    this.units.push({ start: this.index, ...unit })
    this.index = unit.end
  }

  private rest(): string {
    return this.source.slice(this.index)
  }

  private backtickRunAt(offset: number): number {
    let end = offset
    while (this.source[end] === '`') end++
    return end - offset
  }

  private findClosingBackticks(from: number, length: number): number {
    let start = this.source.indexOf('`', from)
    while (start !== -1) {
      const run = this.backtickRunAt(start)
      if (run === length) return start
      start = this.source.indexOf('`', start + run)
    }
    return -1
  }

  /** End of `[label](destination)` or `[label][ref]` starting at the `[` at `open`, or -1. */
  private findLinkEnd(open: number): number {
    let depth = 0
    for (let index = open; index < this.source.length; index++) {
      const char = this.source[index]
      if (char === '\\') {
        index++
      } else if (char === '[') {
        depth++
      } else if (char === ']' && --depth === 0) {
        return this.opensDestination(index + 1) ? this.findBalancedEnd(index + 1) : -1
      }
    }
    return -1
  }

  private opensDestination(offset: number): boolean {
    return this.source[offset] === '(' || this.source[offset] === '['
  }

  /** End (exclusive) of the bracket group opening at `open` (`(` or `[`), or -1. */
  private findBalancedEnd(open: number): number {
    const opener = this.source[open]
    const closer = opener === '(' ? ')' : ']'
    let depth = 0
    for (let index = open; index < this.source.length; index++) {
      const char = this.source[index]
      if (char === '\\') {
        index++
      } else if (char === opener) {
        depth++
      } else if (char === closer && --depth === 0) {
        return index + 1
      } else if (char === '\n' && opener === '[') {
        return -1
      }
    }
    return -1
  }
}
