import { createMarkdownExit, type Token } from 'markdown-exit'
import { containsTemplateSyntax, toVisibleText } from '../../shared/visibleText.ts'
import { InlineMarkdownText } from './InlineMarkdownText.ts'
import { htmlToText } from './renderedText.ts'
import type { SourceSegment } from './SourceSegment.ts'
import { type TextOccurrence, UnsafeEditError } from './TextOccurrence.ts'

/** One block's inline text (heading, paragraph, table cell) and where its characters sit in the segment. */
interface InlineBlock {
  readonly kind: string
  readonly inline: string
  readonly visibleText: string
  /** `offsets[i]` is the segment offset of `inline[i]`; one extra entry marks the end. */
  readonly offsets: readonly number[]
}

interface TableCell {
  readonly row: Token
  readonly column: number
}

const TABLE_CELL = 'Markdown table cell'

const markdown = createMarkdownExit({ html: true, linkify: true, xhtmlOut: true })

/** A range of segment offsets. */
export interface SourceRange {
  readonly start: number
  readonly end: number
}

/**
 * The Markdown body of one slide, parsed the way Slidev parses it (markdown-exit, HTML on). It lists the text blocks
 * a reader sees and proves after an edit that exactly one block changed and the block structure did not.
 */
export class MarkdownBody {
  readonly blocks: readonly InlineBlock[]
  /** Fenced and indented code, which the HTML literal scan must not look into. */
  readonly codeRanges: readonly SourceRange[]
  private readonly structure: string

  constructor(readonly segment: SourceSegment) {
    const tokens = markdown.parse(segment.text, {})
    this.blocks = MarkdownBody.collectBlocks(tokens, segment)
    this.codeRanges = MarkdownBody.collectCode(tokens, segment)
    this.structure = MarkdownBody.structureOf(tokens)
  }

  occurrencesOf(visibleText: string): TextOccurrence[] {
    return this.blocks.flatMap((block, index) =>
      block.visibleText === visibleText ? [new MarkdownInlineOccurrence(this, block, index)] : [],
    )
  }

  /** @throws UnsafeEditError unless `newText` changes only block `index`, and to `expected`. */
  verify(newText: string, index: number, expected: string): void {
    const tokens = markdown.parse(newText, {})
    if (MarkdownBody.structureOf(tokens) !== this.structure)
      throw new UnsafeEditError(
        'The edit would change the structure of the slide (e.g. turn text into a list or heading).',
      )
    const after = MarkdownBody.collectBlocks(tokens, this.segment.withText(newText))
    const changed =
      after.length === this.blocks.length &&
      after.every((block, i) => block.visibleText === (i === index ? expected : this.blocks[i]?.visibleText))
    if (!changed) throw new UnsafeEditError('After the edit the slide would not show exactly the typed text.')
  }

  private static collectBlocks(tokens: readonly Token[], segment: SourceSegment): InlineBlock[] {
    const blocks: InlineBlock[] = []
    const open: Token[] = []
    let row: Token | null = null
    let column = 0
    for (const token of tokens) {
      if (token.nesting === 1) open.push(token)
      if (token.nesting === -1) open.pop()
      if (token.type === 'tr_open') {
        row = token
        column = 0
      }
      const kind = token.type === 'inline' ? MarkdownBody.kindOf(open) : null
      if (!kind) continue
      const cell = kind === TABLE_CELL && row ? { row, column: column++ } : null
      const offsets = MarkdownBody.offsetsOf(segment, token, cell)
      if (!offsets) continue
      blocks.push({
        kind,
        inline: token.content,
        visibleText: toVisibleText(htmlToText(markdown.renderInline(token.content))),
        offsets,
      })
    }
    return blocks
  }

  private static offsetsOf(segment: SourceSegment, token: Token, cell: TableCell | null): number[] | null {
    if (cell) return MarkdownBody.cellOffsets(segment, cell, token.content)
    return token.map && MarkdownBody.lineOffsets(segment, token.map[0], token.content)
  }

  private static kindOf(open: readonly Token[]): string | null {
    const parent = open.at(-1)?.type
    if (parent === 'heading_open') return 'Markdown heading'
    if (parent === 'th_open' || parent === 'td_open') return TABLE_CELL
    if (parent !== 'paragraph_open') return null
    if (open.some((token) => token.type === 'list_item_open')) return 'Markdown list item'
    if (open.some((token) => token.type === 'blockquote_open')) return 'Markdown quote'
    return 'Markdown paragraph'
  }

  /**
   * Segment offsets of each character of `content`, the inline text of a block starting at segment line `firstLine`.
   * Each content line is its source line minus a container prefix (`# `, `- `, `> `, indentation), so it is found
   * after such a prefix; anything else returns null and the block is not offered for editing.
   */
  private static lineOffsets(segment: SourceSegment, firstLine: number, content: string): number[] | null {
    const offsets: number[] = []
    const lines = content.split('\n')
    for (const [index, line] of lines.entries()) {
      const sourceLine = segment.lineText(firstLine + index)
      const column = MarkdownBody.columnAfterPrefix(sourceLine, line)
      if (column === -1) return null
      const lineStart = segment.lineStart(firstLine + index) + column
      for (let char = 0; char < line.length; char++) offsets.push(lineStart + char)
      if (index < lines.length - 1) offsets.push(segment.lineStart(firstLine + index) + sourceLine.length)
    }
    const last = offsets.at(-1)
    offsets.push(last === undefined ? segment.lineStart(firstLine) : last + 1)
    return offsets
  }

  private static columnAfterPrefix(sourceLine: string, contentLine: string): number {
    if (contentLine === '') return sourceLine.length
    let from = 0
    while (true) {
      const column = sourceLine.indexOf(contentLine, from)
      if (column === -1) return -1
      if (/^[\s>]*(?:(?:[-*+]|\d{1,9}[.)]|#{1,6})(?:\s+|$))?(?:\[[ xX]\]\s+)?[\s>]*$/.test(sourceLine.slice(0, column)))
        return column
      from = column + 1
    }
  }

  private static cellOffsets(segment: SourceSegment, { row, column }: TableCell, content: string): number[] | null {
    if (!row.map) return null
    const line = segment.lineText(row.map[0])
    const cells: { start: number; end: number }[] = []
    let start = 0
    for (let index = 0; index <= line.length; index++) {
      if (index === line.length || (line[index] === '|' && line[index - 1] !== '\\')) {
        cells.push({ start, end: index })
        start = index + 1
      }
    }
    const bodyCells = cells.filter(
      (candidate, index) =>
        !((index === 0 || index === cells.length - 1) && line.slice(candidate.start, candidate.end).trim() === ''),
    )
    const target = bodyCells[column]
    if (!target) return null
    const raw = line.slice(target.start, target.end)
    const contentStart = raw.indexOf(content)
    if (contentStart === -1 || content === '') return null
    const begin = segment.lineStart(row.map[0]) + target.start + contentStart
    return Array.from({ length: content.length + 1 }, (_, index) => begin + index)
  }

  private static collectCode(tokens: readonly Token[], segment: SourceSegment): SourceRange[] {
    return tokens.flatMap(({ type, map }) =>
      (type === 'fence' || type === 'code_block') && map
        ? [{ start: segment.lineStart(map[0]), end: segment.lineStart(map[1]) }]
        : [],
    )
  }

  private static structureOf(tokens: readonly Token[]): string {
    return tokens
      .filter((token) => token.type !== 'inline')
      .map((token) => `${token.type}:${token.tag}`)
      .join(' ')
  }
}

class MarkdownInlineOccurrence implements TextOccurrence {
  readonly segment: SourceSegment
  readonly start: number
  readonly end: number
  readonly kind: string

  constructor(
    private readonly body: MarkdownBody,
    private readonly block: InlineBlock,
    private readonly blockIndex: number,
  ) {
    this.segment = body.segment
    this.start = this.sourceOffset(0)
    this.end = this.sourceOffset(block.offsets.length - 1)
    this.kind = block.kind
  }

  rewrite(oldText: string, newText: string): string {
    if (containsTemplateSyntax(newText)) throw new UnsafeEditError('`{{` and `}}` would be read as Vue code.')
    const inline = new InlineMarkdownText(this.block.inline)
    let lastProblem = 'The typed text cannot be written as Markdown here.'
    for (const edit of inline.edits(oldText, newText)) {
      const rendered = toVisibleText(htmlToText(markdown.renderInline(inline.apply(edit))))
      if (rendered !== newText) {
        lastProblem = `The Markdown for the typed text would render as "${rendered}".`
        continue
      }
      const start = this.sourceOffset(edit.start)
      const end = edit.end > edit.start ? this.sourceOffset(edit.end - 1) + 1 : start
      const result = this.segment.withReplacement(start, end, edit.replacement)
      this.body.verify(result, this.blockIndex, newText)
      return result
    }
    throw new UnsafeEditError(lastProblem)
  }

  private sourceOffset(inlineOffset: number): number {
    const offset = this.block.offsets[inlineOffset]
    if (offset === undefined) throw new UnsafeEditError('The text could not be traced back to the Markdown source.')
    return offset
  }
}
