import { readFile } from 'node:fs/promises'
import type { EditFailure } from '../../shared/protocol.ts'
import type { SlideInfoLike, SlideSourceInfo, SlidevDeck } from '../SlidevDeck.ts'
import type { SlideSegments } from './SlideText.ts'
import { SourceSegment } from './SourceSegment.ts'

export interface LoadedSlide {
  readonly segments: SlideSegments
  /** Current contents of every file the segments belong to. */
  readonly files: ReadonlyMap<string, string>
}

/**
 * Reads the sources of a slide from disk and checks them against what Slidev rendered. If the file changed and
 * Slidev has not reloaded it yet, the slide on screen is stale and no edit is based on it.
 */
export class DeckSources {
  constructor(
    private readonly deck: SlidevDeck,
    /** How long to wait for Slidev to pick up a file change (e.g. the previous edit) before calling it a conflict. */
    private readonly settleMs = 2000,
  ) {}

  async load(slideNo: number): Promise<LoadedSlide | EditFailure> {
    const deadline = Date.now() + this.settleMs
    let result = await this.loadOnce(slideNo)
    while (!('segments' in result) && result.reason === 'conflict' && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 100))
      result = await this.loadOnce(slideNo)
    }
    return result
  }

  private async loadOnce(slideNo: number): Promise<LoadedSlide | EditFailure> {
    const slide: SlideInfoLike | undefined = this.deck.data.slides[slideNo - 1]
    if (!slide) return { ok: false, reason: 'invalid-request', message: `There is no slide ${slideNo}.` }

    const files = new Map<string, string>()
    const sources = [slide.source, ...(slide.importChain ?? [])]
    for (const source of sources) {
      if (!(source.filepath in this.deck.data.markdownFiles)) {
        return { ok: false, reason: 'forbidden', message: 'The slide comes from a file that is not part of this deck.' }
      }
      if (!files.has(source.filepath)) files.set(source.filepath, await readFile(source.filepath, 'utf8'))
      if (DeckSources.linesOf(files.get(source.filepath)!, source).text !== source.raw) {
        return {
          ok: false,
          reason: 'conflict',
          message: 'The slide changed on disk and the deck has not reloaded it yet. Try again in a moment.',
          fallback: DeckSources.fallbackOf(slide.source),
        }
      }
    }

    const file = files.get(slide.source.filepath)!
    const segments: SlideSegments = {
      frontmatter: DeckSources.frontmatterOf(file, slide.source),
      body: DeckSources.bodyOf(file, slide.source),
      importerFrontmatter: (slide.importChain ?? [])
        .toReversed()
        .map((importer) => DeckSources.frontmatterOf(files.get(importer.filepath)!, importer))
        .filter((segment): segment is SourceSegment => segment !== null),
    }
    return { segments, files }
  }

  static fallbackOf(source: SlideSourceInfo): { absoluteFile: string; line: number } {
    return { absoluteFile: source.filepath, line: source.contentStart + 1 }
  }

  fallbackFor(slideNo: number): { absoluteFile: string; line: number } | undefined {
    const slide = this.deck.data.slides[slideNo - 1]
    return slide ? DeckSources.fallbackOf(slide.source) : undefined
  }

  private static bodyOf(file: string, source: SlideSourceInfo): SourceSegment {
    const { offset, text } = DeckSources.linesOf(file, source, source.contentStart, source.end)
    return new SourceSegment(source.filepath, offset, text, source.contentStart)
  }

  /** The YAML between a slide's `---` lines, or null when the slide has none. */
  private static frontmatterOf(file: string, source: SlideSourceInfo): SourceSegment | null {
    if (source.contentStart - source.start < 2) return null
    const lines = file.split('\n')
    if (lines[source.start]?.trim() !== '---' || lines[source.contentStart - 1]?.trim() !== '---') return null
    const { offset, text } = DeckSources.linesOf(file, source, source.start + 1, source.contentStart - 1)
    return new SourceSegment(source.filepath, offset, text, source.start + 1)
  }

  /** Lines `[from, to)` of `file` (0-based), joined the way Slidev joins a slide's `raw`, and where they start. */
  private static linesOf(
    file: string,
    source: SlideSourceInfo,
    from = source.start,
    to = source.end,
  ): { offset: number; text: string } {
    const lines = file.split('\n')
    const offset = lines.slice(0, from).reduce((sum, line) => sum + line.length + 1, 0)
    return { offset, text: lines.slice(from, to).join('\n') }
  }
}
