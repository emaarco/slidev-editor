import { ENTITY_PATTERN, decodeEntity } from './renderedText.ts'
import { escapeMarkdownText } from './markdownEscape.ts'
import { UnsafeEditError } from './TextOccurrence.ts'

/** One piece of inline Markdown source and the visible character it renders, if any. */
interface SourceUnit {
  readonly start: number
  readonly end: number
  /** The character a reader sees, or null for pure markup such as a link destination. */
  readonly visible: string | null
  /** Markup that may also be literal text (`*`, `_`, `~`, `[`, `]`): skipped when the visible text does not have it. */
  readonly optional: boolean
  readonly inCode: boolean
}

export interface InlineEdit {
  /** Range in the inline source that is replaced. */
  readonly start: number
  readonly end: number
  readonly replacement: string
}

const OPTIONAL_MARKUP = new Set(['*', '_', '~', '[', ']'])
const ESCAPABLE = /[!-/:-@[-`{-~]/
const HTML_TAG = /^(?:<!--[\s\S]*?-->|<\/?[A-Za-z][\w:-]*(?:\s[^<>]*)?\/?>)/
const AUTOLINK = /^<([A-Za-z][A-Za-z\d+.-]{1,31}:[^<>\s]*|[\w.!#$%&'*+/=?^`{|}~-]+@[\w-]+(?:\.[\w-]+)*)>/
const EMPHASIS_MARKERS = ['**', '__', '~~', '*', '_', '`']

/**
 * The inline source of one Markdown block (a heading's or paragraph's text) and the visible text it renders.
 * It maps every visible character back to the source characters that produce it, so an edit of the visible text
 * becomes the smallest edit of the source: the formatting around the change stays as it was written.
 */
export class InlineMarkdownText {
  private readonly units: readonly SourceUnit[]

  constructor(readonly source: string) {
    this.units = InlineMarkdownText.tokenize(source)
  }

  /**
   * Source edits that would turn `oldText` into `newText`, both as a reader sees them (whitespace collapsed), the
   * smallest first. Where the change touches formatting markers there are several readings (inside or outside the
   * `**`); the caller keeps the first one that renders exactly the new text.
   * @throws UnsafeEditError when the visible text cannot be traced to the source unambiguously.
   */
  edits(oldText: string, newText: string): InlineEdit[] {
    const alignment = this.align(oldText)
    if (!alignment) throw new UnsafeEditError('The visible text could not be traced back to the Markdown source.')

    const prefix = commonPrefixLength(oldText, newText)
    const suffix = commonSuffixLength(oldText, newText, prefix)
    const removedFrom = prefix
    const removedTo = oldText.length - suffix
    const inserted = newText.slice(prefix, newText.length - suffix)

    let start: number
    let end: number
    let inCode: boolean
    if (removedTo > removedFrom) {
      start = alignment[removedFrom]!.start
      end = alignment[removedTo - 1]!.end
      inCode = alignment[removedFrom]!.inCode
    } else if (removedFrom > 0) {
      start = end = alignment[removedFrom - 1]!.end
      inCode = alignment[removedFrom - 1]!.inCode
    } else {
      start = end = alignment[0]?.start ?? 0
      inCode = alignment[0]?.inCode ?? false
    }

    const markupBefore = this.markupRunEndingAt(start)
    const markupAfter = this.markupRunStartingAt(end)
    const ranges: [number, number][] = [
      [start, end],
      [start - markupBefore, end],
      [start, end + markupAfter],
      [start - markupBefore, end + markupAfter],
    ]
    const seen = new Set<string>()
    return ranges.flatMap(([from, to]) => {
      const [widenedFrom, widenedTo] = inserted === '' ? this.dropEmptiedMarkup(from, to) : [from, to]
      const key = `${widenedFrom}:${widenedTo}`
      if (seen.has(key)) return []
      seen.add(key)
      return [{ start: widenedFrom, end: widenedTo, replacement: this.encode(inserted, widenedFrom, inCode) }]
    })
  }

  /** Applies an edit from `edit()` to the source. */
  apply(edit: InlineEdit): string {
    return this.source.slice(0, edit.start) + edit.replacement + this.source.slice(edit.end)
  }

  /** Length of the formatting markers (`**`, `_`, …) that end exactly at `offset`. */
  private markupRunEndingAt(offset: number): number {
    let length = 0
    for (let index = this.units.length - 1; index >= 0; index--) {
      const unit = this.units[index]!
      if (unit.end > offset - length) continue
      if (unit.end !== offset - length || !unit.optional) break
      length += unit.end - unit.start
    }
    return length
  }

  /** Length of the formatting markers that start exactly at `offset`. */
  private markupRunStartingAt(offset: number): number {
    let length = 0
    for (const unit of this.units) {
      if (unit.start < offset + length) continue
      if (unit.start !== offset + length || !unit.optional) break
      length += unit.end - unit.start
    }
    return length
  }

  private encode(text: string, at: number, inCode: boolean): string {
    if (!inCode) return escapeMarkdownText(text, at === 0 || this.source[at - 1] === '\n')
    if (text.includes('`')) throw new UnsafeEditError('A backtick cannot be typed inside inline code.')
    return text
  }

  /** Widens a deletion over formatting markers that would otherwise be left with nothing between them (`****`). */
  private dropEmptiedMarkup(start: number, end: number): [number, number] {
    let widened = true
    while (widened) {
      widened = false
      for (const marker of EMPHASIS_MARKERS) {
        const before = this.source.slice(start - marker.length, start)
        const after = this.source.slice(end, end + marker.length)
        if (start >= marker.length && before === marker && after === marker) {
          start -= marker.length
          end += marker.length
          widened = true
          break
        }
      }
    }
    return [start, end]
  }

  /** For every character of `visibleText`, the source unit that renders it; null when they do not line up. */
  private align(visibleText: string): SourceUnit[] | null {
    const aligned: SourceUnit[] = []
    for (const unit of this.units) {
      if (unit.visible === null) continue
      const expected = visibleText[aligned.length]
      if (expected !== undefined && unit.visible === expected) {
        aligned.push(unit)
      } else if (unit.optional) {
        continue
      } else if (
        unit.visible === ' ' &&
        (aligned.length === 0 || visibleText[aligned.length - 1] === ' ' || expected === undefined)
      ) {
        continue
      } else {
        return null
      }
    }
    return aligned.length === visibleText.length ? aligned : null
  }

  private static tokenize(source: string): SourceUnit[] {
    const units: SourceUnit[] = []
    const text = (start: number, end: number, char: string, inCode = false): void => {
      units.push({ start, end, visible: /[\s ]/.test(char) ? ' ' : char, optional: false, inCode })
    }
    const markup = (start: number, end: number): void => {
      units.push({ start, end, visible: null, optional: false, inCode: false })
    }

    let index = 0
    while (index < source.length) {
      const char = source[index]!
      const rest = source.slice(index)

      if (char === '\\' && index + 1 < source.length) {
        const next = source[index + 1]!
        if (next === '\n') {
          text(index, index + 2, ' ')
          index += 2
          continue
        }
        if (ESCAPABLE.test(next)) {
          text(index, index + 2, next)
          index += 2
          continue
        }
      }

      if (char === '`') {
        const fence = /^`+/.exec(rest)![0]
        const close = InlineMarkdownText.findClosingBackticks(source, index + fence.length, fence.length)
        if (close !== -1) {
          markup(index, index + fence.length)
          for (let inner = index + fence.length; inner < close; inner++) text(inner, inner + 1, source[inner]!, true)
          markup(close, close + fence.length)
          index = close + fence.length
          continue
        }
        for (let inner = index; inner < index + fence.length; inner++) text(inner, inner + 1, '`')
        index += fence.length
        continue
      }

      if (char === '<') {
        const autolink = AUTOLINK.exec(rest)
        if (autolink) {
          markup(index, index + 1)
          for (let inner = 1; inner <= autolink[1]!.length; inner++)
            text(index + inner, index + inner + 1, source[index + inner]!)
          markup(index + autolink[0].length - 1, index + autolink[0].length)
          index += autolink[0].length
          continue
        }
        const tag = HTML_TAG.exec(rest)
        if (tag) {
          markup(index, index + tag[0].length)
          index += tag[0].length
          continue
        }
      }

      if (char === '&') {
        const entity = ENTITY_PATTERN.exec(rest)
        const decoded = entity ? decodeEntity(entity[0]) : null
        if (entity && decoded !== null && [...decoded].length === 1) {
          text(index, index + entity[0].length, decoded)
          index += entity[0].length
          continue
        }
      }

      if (char === '!' && source[index + 1] === '[') {
        const imageEnd = InlineMarkdownText.findLinkEnd(source, index + 1)
        if (imageEnd !== -1) {
          markup(index, imageEnd)
          index = imageEnd
          continue
        }
      }

      if (char === ']' && (source[index + 1] === '(' || source[index + 1] === '[')) {
        const destinationEnd = InlineMarkdownText.findBalancedEnd(source, index + 1)
        if (destinationEnd !== -1) {
          markup(index, destinationEnd)
          index = destinationEnd
          continue
        }
      }

      if (OPTIONAL_MARKUP.has(char)) {
        units.push({ start: index, end: index + 1, visible: char, optional: true, inCode: false })
        index++
        continue
      }

      const codePoint = String.fromCodePoint(source.codePointAt(index)!)
      text(index, index + codePoint.length, codePoint)
      index += codePoint.length
    }
    return units
  }

  private static findClosingBackticks(source: string, from: number, length: number): number {
    let index = from
    while (index < source.length) {
      const next = source.indexOf('`', index)
      if (next === -1) return -1
      const run = /^`+/.exec(source.slice(next))![0].length
      if (run === length) return next
      index = next + run
    }
    return -1
  }

  /** End of `[label](destination)` or `[label][ref]` starting at the `[` at `open`, or -1. */
  private static findLinkEnd(source: string, open: number): number {
    let depth = 0
    for (let index = open; index < source.length; index++) {
      const char = source[index]
      if (char === '\\') {
        index++
      } else if (char === '[') {
        depth++
      } else if (char === ']' && --depth === 0) {
        return source[index + 1] === '(' || source[index + 1] === '['
          ? InlineMarkdownText.findBalancedEnd(source, index + 1)
          : -1
      }
    }
    return -1
  }

  /** End (exclusive) of the bracket group opening at `open` (`(` or `[`), or -1. */
  private static findBalancedEnd(source: string, open: number): number {
    const opener = source[open]
    const closer = opener === '(' ? ')' : ']'
    let depth = 0
    for (let index = open; index < source.length; index++) {
      const char = source[index]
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

function commonPrefixLength(a: string, b: string): number {
  let length = 0
  while (length < a.length && length < b.length && a[length] === b[length]) length++
  return length
}

function commonSuffixLength(a: string, b: string, prefix: number): number {
  let length = 0
  while (
    length < a.length - prefix &&
    length < b.length - prefix &&
    a[a.length - 1 - length] === b[b.length - 1 - length]
  )
    length++
  return length
}
