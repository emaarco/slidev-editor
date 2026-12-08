import type { TextTarget } from '../../shared/protocol.ts'
import { toVisibleText } from '../../shared/visibleText.ts'
import { type ActiveSlide, activeSlideOf, isExcludedFromText, isHiddenUntilClick, isInline } from './slideDom.ts'

/**
 * The element whose text a click at `target` means (a heading, a paragraph, a list item, a component's label), or
 * null if there is none to edit.
 */
export function textElementAt(target: Element, slide: ActiveSlide): HTMLElement | null {
  if (isHiddenUntilClick(target)) return null
  return textBlockAt(target, slide)
}

/** The text block at `target`, also when it is hidden until a later click. */
function textBlockAt(target: Element, slide: ActiveSlide): HTMLElement | null {
  if (isExcludedFromText(target)) return null
  let element: Element = target
  while (isInline(element) && element.parentElement && element !== slide.root) element = element.parentElement
  if (element === slide.root || !(element instanceof HTMLElement) || !slide.root.contains(element)) return null
  return toVisibleText(ownTextOf(element)) === '' ? null : element
}

/** The text of `element` and its inline descendants; nested blocks (a sub-list) and excluded content are skipped. */
export function ownTextOf(element: Element): string {
  let text = ''
  for (const node of element.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) text += node.textContent ?? ''
    else if (node instanceof Element && isPartOfText(node)) text += ownTextOf(node)
  }
  return text
}

/** What the server needs to find this element's text in the slide's sources. */
export function textTargetOf(element: HTMLElement, slide: ActiveSlide): TextTarget {
  const text = toVisibleText(ownTextOf(element))
  const same = elementsShowing(text, slide)
  return {
    slideNo: slide.no,
    text,
    occurrence: Math.max(0, same.indexOf(element)),
    occurrenceCount: Math.max(1, same.length),
  }
}

/** The element that shows `target` on the active slide now (after a re-render), or null. */
export function findTextElement(target: TextTarget): { element: HTMLElement; slide: ActiveSlide } | null {
  const slide = activeSlideOf(document.querySelector(`.slidev-page.slidev-page-active.slidev-page-${target.slideNo}`))
  if (!slide) return null
  const same = elementsShowing(target.text, slide)
  const element = same.length === target.occurrenceCount ? same[target.occurrence] : undefined
  return element ? { element, slide } : null
}

/** Every text block showing `text`, in page order; hidden clicks count too, since their source is there. */
function elementsShowing(text: string, slide: ActiveSlide): HTMLElement[] {
  return [...slide.root.querySelectorAll<HTMLElement>('*')].filter(
    (candidate) => textBlockAt(candidate, slide) === candidate && toVisibleText(ownTextOf(candidate)) === text,
  )
}

function isPartOfText(element: Element): boolean {
  if (element.getAttribute('contenteditable') === 'false') return false
  return isInline(element) && !element.matches('svg, img, .katex, [data-slidev-addon-editor-ignore]')
}
