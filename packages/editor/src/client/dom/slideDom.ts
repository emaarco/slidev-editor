/** The slide currently shown in the play view: its root element and its 1-based number. */
export interface ActiveSlide {
  readonly root: HTMLElement
  readonly no: number
}

const EXCLUDED = [
  'pre',
  'svg',
  'canvas',
  'iframe',
  'video',
  'audio',
  'input',
  'textarea',
  'select',
  'button',
  '.katex',
  '.mermaid',
  '.monaco-editor',
  '.slidev-code',
  '[contenteditable]',
  '[data-slidev-addon-editor-ignore]',
].join(',')

/** The active slide that contains `element`, or null for anything else (other slides, controls, overlays). */
export function activeSlideOf(element: Element | null): ActiveSlide | null {
  const root = element?.closest<HTMLElement>('.slidev-page.slidev-page-active')
  if (!root) return null
  const no = /\bslidev-page-(\d+)\b/.exec(root.className)?.[1]
  return no ? { root, no: Number(no) } : null
}

/** Whether `element` sits in something that is not slide text: code, diagrams, form controls. */
export function isExcludedFromText(element: Element): boolean {
  return element.closest(EXCLUDED) !== null
}

/** Whether `element` is hidden until a later click (`v-click`): not offered for editing, but still counted. */
export function isHiddenUntilClick(element: Element): boolean {
  return element.closest('.slidev-vclick-hidden') !== null
}

/** Inline content (`strong`, `a`, `code`, …) belongs to the text around it; anything boxed is a block of its own. */
export function isInline(element: Element): boolean {
  const display = getComputedStyle(element).display
  return display === 'inline' || display === 'contents'
}
