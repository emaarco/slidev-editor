import type { EditCandidate } from '../../contract/EditorAdapter.ts'
import type { AdapterMatch, EditorRegistry } from '../registry/EditorRegistry.ts'
import { editCandidatesAt } from './editCandidates.ts'
import { isPropText } from './propText.ts'
import { type ActiveSlide, activeSlideOf } from './slideDom.ts'
import { textElementAt } from './textElements.ts'

/** What a click edits: a file in an adapter's editor, or a text on the slide. */
export type EditTarget =
  | { readonly kind: 'editor'; readonly element: Element; readonly match: AdapterMatch }
  | { readonly kind: 'text'; readonly element: HTMLElement; readonly slide: ActiveSlide }

/** What there is to edit at one point of a slide: the text block there and the best claim of an editor. */
interface Editables {
  readonly slide: ActiveSlide
  readonly text: HTMLElement | null
  readonly match: AdapterMatch | undefined
}

/** What a click on `element` edits, or null when there is nothing to edit. */
export function editTargetAt(element: Element | null, registry: EditorRegistry): EditTarget | null {
  const slide = activeSlideOf(element)
  if (!element || !slide) return null
  const [match] = registry.matchesFor(editCandidatesAt(element, slide.root))
  return chooseTarget({ slide, text: textElementAt(element, slide), match })
}

/** An editor's claim wins over the text, except over text that belongs to the claiming component itself. */
export function chooseTarget({ slide, text, match }: Editables): EditTarget | null {
  if (match && !(text && isOwnText(text, match.candidate, slide)))
    return { kind: 'editor', element: match.candidate.element, match }
  return text ? { kind: 'text', element: text, slide } : null
}

/** A layout's text is the slide's (its title, its slots); any other component owns only the text of its props. */
function isOwnText(text: HTMLElement, candidate: EditCandidate, slide: ActiveSlide): boolean {
  return isSlideLayout(candidate, slide) || isPropText(text.textContent ?? '', candidate)
}

/** The layout fills the slide: it is the slide's direct child, or the slide itself when it has several root elements. */
function isSlideLayout({ element }: EditCandidate, { root }: ActiveSlide): boolean {
  return element === root || element.parentElement === root
}
