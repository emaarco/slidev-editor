import { writeFile } from 'node:fs/promises'
import { relative, sep } from 'node:path'
import type {
  EditFailure,
  SourceLocation,
  TextCommitRequest,
  TextCommitResponse,
  TextResolveResponse,
  TextTarget,
} from '../../shared/protocol.ts'
import { containsTemplateSyntax, toVisibleText } from '../../shared/visibleText.ts'
import { DeckSources, type LoadedSlide } from './DeckSources.ts'
import { SlideText } from './SlideText.ts'
import { type TextOccurrence, UnsafeEditError } from './TextOccurrence.ts'

/**
 * Resolves a rendered text to the one place in the deck's sources that produces it, and writes an edit there.
 * Every commit re-reads the files and resolves again, so it never writes on the basis of an older read.
 */
export class TextEditService {
  private queue: Promise<unknown> = Promise.resolve()

  constructor(
    private readonly sources: DeckSources,
    private readonly userRoot: string,
  ) {}

  async resolve(target: TextTarget): Promise<TextResolveResponse> {
    const found = await this.locate(target)
    if ('ok' in found) return found
    return { ok: true, location: this.locationOf(found.occurrence) }
  }

  commit(request: TextCommitRequest): Promise<TextCommitResponse> {
    const result = this.queue.then(() => this.write(request))
    this.queue = result.catch(() => undefined)
    return result
  }

  private async write(request: TextCommitRequest): Promise<TextCommitResponse> {
    const newText = toVisibleText(request.newText)
    const refusal = this.refuseInput(newText, request.slideNo)
    if (refusal) return refusal

    const found = await this.locate(request)
    if ('ok' in found && found.reason === 'not-found') {
      return {
        ...found,
        reason: 'conflict',
        message: 'The text you started from is no longer in the source (it changed on disk). Nothing was saved.',
      }
    }
    if ('ok' in found) return found
    const { occurrence, loaded } = found
    try {
      const segmentText = occurrence.rewrite(toVisibleText(request.text), newText)
      const file = loaded.files.get(occurrence.segment.absoluteFile)!
      const segment = occurrence.segment
      const updated = file.slice(0, segment.offset) + segmentText + file.slice(segment.offset + segment.text.length)
      await writeFile(segment.absoluteFile, updated, 'utf8')
      return { ok: true, location: this.locationOf(occurrence) }
    } catch (error) {
      if (!(error instanceof UnsafeEditError)) throw error
      return {
        ok: false,
        reason: 'unsafe',
        message: error.message,
        fallback: this.sources.fallbackFor(request.slideNo),
      }
    }
  }

  private refuseInput(newText: string, slideNo: number): EditFailure | null {
    const fallback = this.sources.fallbackFor(slideNo)
    if (newText === '')
      return { ok: false, reason: 'unsafe', message: 'Empty text: remove the element in the source instead.', fallback }
    if (containsTemplateSyntax(newText))
      return {
        ok: false,
        reason: 'unsafe',
        message: '`{{` and `}}` are Vue syntax in a slide and cannot be typed here.',
        fallback,
      }
    return null
  }

  private async locate(target: TextTarget): Promise<{ occurrence: TextOccurrence; loaded: LoadedSlide } | EditFailure> {
    const loaded = await this.sources.load(target.slideNo)
    if ('ok' in loaded) return loaded
    const fallback = this.sources.fallbackFor(target.slideNo)
    const visibleText = toVisibleText(target.text)
    const occurrences = new SlideText(loaded.segments).occurrencesOf(visibleText)

    if (occurrences.length === 0) {
      return {
        ok: false,
        reason: 'not-found',
        message: 'This text is not written in the slide itself; it comes from a layout, a component or another file.',
        fallback,
      }
    }
    if (occurrences.length === 1) return { occurrence: occurrences[0]!, loaded }
    if (target.occurrenceCount === occurrences.length && occurrences[target.occurrence]) {
      return { occurrence: occurrences[target.occurrence]!, loaded }
    }
    return {
      ok: false,
      reason: 'ambiguous',
      message: `The slide's source has ${occurrences.length} places with this text and it is not clear which one is shown here.`,
      fallback,
    }
  }

  private locationOf(occurrence: TextOccurrence): SourceLocation {
    return {
      file: relative(this.userRoot, occurrence.segment.absoluteFile).split(sep).join('/'),
      line: occurrence.segment.fileLineAt(occurrence.start),
      kind: occurrence.kind,
    }
  }
}
