import type { SourceSegment } from './SourceSegment.ts'

/** Thrown when an edit cannot be written without risking the meaning or structure of the source. */
export class UnsafeEditError extends Error {
  override readonly name = 'UnsafeEditError'
}

/**
 * One place in a source file that renders a given visible text. It knows how to write a new text in its own syntax
 * (Markdown, YAML, HTML) and checks the result before handing it out.
 */
export interface TextOccurrence {
  readonly segment: SourceSegment
  /** Character range within `segment.text` that holds the text. */
  readonly start: number
  readonly end: number
  /** What the text is, for people: "Markdown heading", "frontmatter `title`", … */
  readonly kind: string
  /**
   * The whole segment with the text changed from `oldText` to `newText` (both visible text).
   * @throws UnsafeEditError when the change cannot be expressed safely in this syntax.
   */
  rewrite(oldText: string, newText: string): string
}
