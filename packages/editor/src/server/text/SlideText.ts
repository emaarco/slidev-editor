import { FrontmatterBlock } from './FrontmatterBlock.ts'
import { HtmlLiterals } from './HtmlLiterals.ts'
import { MarkdownBody } from './MarkdownBody.ts'
import type { SourceSegment } from './SourceSegment.ts'
import type { TextOccurrence } from './TextOccurrence.ts'

/** The source parts that can produce the text of one slide. */
export interface SlideSegments {
  /** The slide's own frontmatter (without the `---` lines), if it has one. */
  readonly frontmatter: SourceSegment | null
  readonly body: SourceSegment
  /** Frontmatter of the slides that import this one with `src:`, nearest first; they override its own. */
  readonly importerFrontmatter: readonly SourceSegment[]
}

/** Finds every place in a slide's sources that renders a given visible text. */
export class SlideText {
  constructor(private readonly segments: SlideSegments) {}

  occurrencesOf(visibleText: string): TextOccurrence[] {
    const body = new MarkdownBody(this.segments.body)
    const markdown = body.occurrencesOf(visibleText)
    const html = new HtmlLiterals(this.segments.body, body.codeRanges)
      .occurrencesOf(visibleText)
      .filter((literal) => !markdown.some((block) => literal.start >= block.start && literal.end <= block.end))
    const frontmatter = [this.segments.frontmatter, ...this.segments.importerFrontmatter]
      .filter((segment): segment is SourceSegment => segment !== null)
      .flatMap((segment) => new FrontmatterBlock(segment).occurrencesOf(visibleText))
    return [...frontmatter, ...[...markdown, ...html].toSorted((a, b) => a.start - b.start)]
  }
}
