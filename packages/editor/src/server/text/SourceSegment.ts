/** Where a segment lies in its file, and its text. */
export interface SegmentSource {
  readonly absoluteFile: string
  readonly offset: number
  readonly text: string
  /** 0-based line of the segment's first character in the file. */
  readonly firstLine: number
}

/**
 * A contiguous part of a source file the locator may edit: a slide's Markdown body or a frontmatter block.
 * Offsets inside the segment are relative to `text`; `offset` places the segment in its file.
 */
export class SourceSegment implements SegmentSource {
  readonly absoluteFile: string
  readonly offset: number
  readonly text: string
  readonly firstLine: number
  private readonly lineStarts: readonly number[]

  constructor({ absoluteFile, offset, text, firstLine }: SegmentSource) {
    this.absoluteFile = absoluteFile
    this.offset = offset
    this.text = text
    this.firstLine = firstLine
    const starts = [0]
    for (let index = 0; index < text.length; index++) {
      if (text[index] === '\n') starts.push(index + 1)
    }
    this.lineStarts = starts
  }

  /** Character offset in `text` where 0-based segment line `line` starts. */
  lineStart(line: number): number {
    return this.lineStarts[Math.min(line, this.lineStarts.length - 1)] ?? this.text.length
  }

  /** The text of 0-based segment line `line`, without its line break. */
  lineText(line: number): string {
    const start = this.lineStart(line)
    const nextStart = this.lineStarts[line + 1]
    return this.text.slice(start, nextStart === undefined ? this.text.length : nextStart - 1)
  }

  /** 1-based line in the file for a character offset in `text`. */
  fileLineAt(index: number): number {
    const next = this.lineStarts.findIndex((start) => start > index)
    return this.firstLine + (next === -1 ? this.lineStarts.length : next)
  }

  /** A segment at the same place with another text. */
  withText(text: string): SourceSegment {
    return new SourceSegment({ absoluteFile: this.absoluteFile, offset: this.offset, text, firstLine: this.firstLine })
  }

  /** The segment's text with `[start, end)` replaced. */
  withReplacement(start: number, end: number, replacement: string): string {
    return this.text.slice(0, start) + replacement + this.text.slice(end)
  }
}
