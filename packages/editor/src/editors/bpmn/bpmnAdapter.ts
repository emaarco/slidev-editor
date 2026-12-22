import { defineEditorAdapter, EDITOR_CONTRACT_VERSION, type EditCandidate } from 'slidev-addon-editor/contract'

/** Components of slidev-addon-diagram-js that render a BPMN file from `bpmnFilePath`. */
const DIAGRAM_JS_COMPONENTS: ReadonlySet<string> = new Set([
  'Bpmn',
  'BpmnModeler',
  'BpmnTokenSimulation',
  'BpmnPathSimulation',
  'BpmnExplore',
])

/** The .bpmn file a candidate shows: a diagram-js component's `bpmnFilePath`, or any string prop ending in `.bpmn`. */
export function bpmnFileOf(candidate: EditCandidate): string | null {
  if (candidate.componentName === null) return null
  const { props } = candidate
  if (DIAGRAM_JS_COMPONENTS.has(candidate.componentName) && typeof props.bpmnFilePath === 'string')
    return props.bpmnFilePath
  const value = Object.values(props).find(
    (prop): prop is string => typeof prop === 'string' && /\.bpmn(?:[?#].*)?$/i.test(prop),
  )
  return value ?? null
}

/** Opens BPMN diagrams in the bpmn-js modeler (the bpmn.io modeler, not a re-implementation). */
export const bpmnAdapter = defineEditorAdapter({
  contractVersion: EDITOR_CONTRACT_VERSION,
  id: 'bpmn',
  label: 'BPMN modeler',
  match(candidate) {
    const url = bpmnFileOf(candidate)
    return url ? { url } : null
  },
  async mount({ container, asset, setDirty }) {
    const [{ default: Modeler }] = await Promise.all([
      import('bpmn-js/lib/Modeler'),
      import('bpmn-js/dist/assets/diagram-js.css'),
      import('bpmn-js/dist/assets/bpmn-js.css'),
      import('bpmn-js/dist/assets/bpmn-font/css/bpmn-embedded.css'),
    ])
    const canvas = document.createElement('div')
    canvas.style.cssText = 'position:absolute;inset:0;background:#fff'
    container.append(canvas)
    const modeler = new Modeler({ container: canvas })
    try {
      await modeler.importXML(asset.content)
    } catch (error) {
      modeler.destroy()
      throw error
    }
    // Centred, and scaled down only when the diagram is larger than the window (never zoomed in). The container
    // gets its size with the window's layout, so wait for that first.
    await sizeOf(canvas)
    modeler.get<{ zoom(level: 'fit-viewport', center: 'auto'): number }>('canvas').zoom('fit-viewport', 'auto')

    const commandStack = modeler.get<{ canUndo(): boolean }>('commandStack')
    modeler.on('commandStack.changed', () => setDirty(commandStack.canUndo()))

    return {
      async serialize() {
        const { xml } = await modeler.saveXML({ format: true })
        if (!xml) throw new Error('bpmn-js returned no XML.')
        return xml
      },
      destroy() {
        modeler.destroy()
      },
    }
  },
})

/** Resolves once the element has a size, so a zoom can measure the viewport. */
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
