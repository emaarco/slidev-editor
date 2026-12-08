/**
 * A contiguous part of a source file the locator may edit: a slide's Markdown body or a frontmatter block.
 * Offsets inside the segment are relative to `text`; `offset` places the segment in its file.
 */
export class SourceSegment {
  private readonly lineStarts: readonly number[]

  constructor(
    readonly absoluteFile: string,
    readonly offset: number,
    readonly text: string,
    /** 0-based line of the segment's first character in the file. */
    readonly firstLine: number,
  ) {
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
    const next = line + 1 < this.lineStarts.length ? this.lineStarts[line + 1]! - 1 : this.text.length
    return this.text.slice(start, next)
  }

  /** 1-based line in the file for a character offset in `text`. */
  fileLineAt(index: number): number {
    let line = 0
    while (line + 1 < this.lineStarts.length && this.lineStarts[line + 1]! <= index) line++
    return this.firstLine + line + 1
  }

  /** The same segment with `[start, end)` replaced. */
  withReplacement(start: number, end: number, replacement: string): string {
    return this.text.slice(0, start) + replacement + this.text.slice(end)
  }
}
