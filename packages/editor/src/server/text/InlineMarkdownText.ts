import { InlineMarkdownTokenizer, type SourceUnit } from './InlineMarkdownTokenizer.ts'
import { escapeMarkdownText } from './markdownEscape.ts'
import { UnsafeEditError } from './TextOccurrence.ts'

export interface InlineEdit {
  /** Range in the inline source that is replaced. */
  readonly start: number
  readonly end: number
  readonly replacement: string
}

interface ChangedSource {
  readonly start: number
  readonly end: number
  readonly inCode: boolean
}

const EMPHASIS_MARKERS = ['**', '__', '~~', '*', '_', '`']

/**
 * The inline source of one Markdown block (a heading's or paragraph's text) and the visible text it renders.
 * It maps every visible character back to the source characters that produce it, so an edit of the visible text
 * becomes the smallest edit of the source: the formatting around the change stays as it was written.
 */
export class InlineMarkdownText {
  private readonly units: readonly SourceUnit[]

  constructor(readonly source: string) {
    this.units = new InlineMarkdownTokenizer(source).tokenize()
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
    const inserted = newText.slice(prefix, newText.length - suffix)
    const { start, end, inCode } = InlineMarkdownText.changedSource(alignment, prefix, oldText.length - suffix)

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

  /** The source range behind the visible characters `[from, to)`; empty, next to its neighbour, for an insertion. */
  private static changedSource(alignment: readonly SourceUnit[], from: number, to: number): ChangedSource {
    const first = alignment[from]
    const last = alignment[to - 1]
    if (to > from && first && last) return { start: first.start, end: last.end, inCode: first.inCode }
    const before = alignment[from - 1]
    if (before) return { start: before.end, end: before.end, inCode: before.inCode }
    const start = first?.start ?? 0
    return { start, end: start, inCode: first?.inCode ?? false }
  }

  /** Applies an edit from `edit()` to the source. */
  apply(edit: InlineEdit): string {
    return this.source.slice(0, edit.start) + edit.replacement + this.source.slice(edit.end)
  }

  /** Length of the formatting markers (`**`, `_`, …) that end exactly at `offset`. */
  private markupRunEndingAt(offset: number): number {
    let length = 0
    for (const unit of this.units.toReversed()) {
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
      } else if (!unit.optional && !InlineMarkdownText.isCollapsedSpace(unit, visibleText, aligned.length)) {
        return null
      }
    }
    return aligned.length === visibleText.length ? aligned : null
  }

  /** Whether `unit` is whitespace a reader does not see before `position`: next to a space, or at either end. */
  private static isCollapsedSpace(unit: SourceUnit, visibleText: string, position: number): boolean {
    if (unit.visible !== ' ') return false
    return position === 0 || visibleText[position - 1] === ' ' || position >= visibleText.length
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
