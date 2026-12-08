import {
  defineEditorAdapter,
  EDITOR_CONTRACT_VERSION,
  type EditCandidate,
  type EditorAdapter,
} from 'slidev-addon-editor/contract'
import type { DiagramJsNotation } from './notations.ts'

/**
 * Above the built-in BPMN editor of slidev-addon-editor (priority 0): a diagram-js component opens in diagram-js' own
 * modeler, the one its workspace shows mid-talk.
 */
const PRIORITY = 1
const PROPERTIES_PANEL_WIDTH = '320px'

/** The file a diagram-js component of this notation shows, from its file prop. */
export function diagramFileOf(notation: DiagramJsNotation, candidate: EditCandidate): string | null {
  if (!candidate.componentName || !notation.components.includes(candidate.componentName)) return null
  const file = candidate.props[notation.filePathProp]
  return typeof file === 'string' && file.length > 0 ? file : null
}

/** An editor adapter that opens one notation of slidev-addon-diagram-js in its modeler. */
export function diagramJsAdapter(notation: DiagramJsNotation): EditorAdapter {
  return defineEditorAdapter({
    contractVersion: EDITOR_CONTRACT_VERSION,
    id: notation.id,
    label: notation.label,
    priority: PRIORITY,
    match(candidate) {
      const url = diagramFileOf(notation, candidate)
      return url ? { url } : null
    },
    async mount({ container, asset, candidate, colorScheme, setDirty }) {
      const { notation: modeler, styles } = await notation.load(candidate.props, colorScheme)
      const stylesheet = styles ? attachStylesheet(styles) : null
      const { canvas, propertiesPanel } = layout(container, modeler.hasPropertiesPanel === true)
      // The modeler fits the diagram into its canvas when it opens; the canvas has its size only after layout.
      await sizeOf(canvas)
      try {
        const session = await modeler.openModeler(asset.content, { canvas, propertiesPanel })
        session.onChange((change) => {
          if (change === 'model') void session.exportChanges().then((changes) => setDirty(changes !== null))
        })
        session.fit()
        return {
          serialize: () => session.exportSource(),
          destroy() {
            session.destroy()
            stylesheet?.remove()
          },
        }
      } catch (error) {
        stylesheet?.remove()
        throw error
      }
    },
  })
}

function layout(
  container: HTMLElement,
  withPropertiesPanel: boolean,
): { canvas: HTMLElement; propertiesPanel?: HTMLElement } {
  const canvas = document.createElement('div')
  canvas.style.cssText = `position:absolute;inset:0 ${withPropertiesPanel ? PROPERTIES_PANEL_WIDTH : '0'} 0 0`
  container.append(canvas)
  if (!withPropertiesPanel) return { canvas }
  const propertiesPanel = document.createElement('div')
  propertiesPanel.style.cssText = `position:absolute;inset:0 0 0 auto;width:${PROPERTIES_PANEL_WIDTH};overflow:auto;border-left:1px solid #e5e7eb`
  container.append(propertiesPanel)
  return { canvas, propertiesPanel }
}

function attachStylesheet(css: string): HTMLStyleElement {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  return style
}

/** Resolves once the element has a size, so the modeler can fit the diagram into it. */
function sizeOf(element: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    const observer = new ResizeObserver(([entry]) => {
      if (!entry || entry.contentRect.width === 0 || entry.contentRect.height === 0) return
      observer.disconnect()
      resolve()
    })
    observer.observe(element)
  })
}
