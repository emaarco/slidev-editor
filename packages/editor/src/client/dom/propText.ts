import type { EditCandidate } from '../../contract/EditorAdapter.ts'
import { toVisibleText } from '../../shared/visibleText.ts'

/**
 * Whether a text inside a component an editor claims is one of that component's own string props, as a `<Figure
 * caption>` or a `<Card title>` is. Such text is edited as text; the rest of the component (the drawing, a file's
 * contents) opens the editor.
 */
export function isPropText(text: string, candidate: EditCandidate): boolean {
  if (candidate.componentName === null) return false
  const visible = toVisibleText(text)
  return (
    visible.length > 0 &&
    Object.values(candidate.props).some((prop) => typeof prop === 'string' && toVisibleText(prop) === visible)
  )
}
