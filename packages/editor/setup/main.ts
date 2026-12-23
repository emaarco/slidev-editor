import { defineAppSetup } from '@slidev/types'

/** Set by `setup/vite-plugins.ts`: whether the deck installs slidev-addon-diagram-js, an optional peer dependency. */
declare const SLIDEV_ADDON_EDITOR_HAS_DIAGRAM_JS: boolean

export default defineAppSetup(async () => {
  // Only in `slidev dev`: in a built deck this branch, the contract and the editors (bpmn-js, Excalidraw with React,
  // the diagram-js modelers) are dropped.
  if (!import.meta.env.DEV) return
  const [{ registerEditorAdapter }, { bpmnAdapter }, { excalidrawAdapter }] = await Promise.all([
    import('../src/contract/index.ts'),
    import('../src/editors/bpmn/bpmnAdapter.ts'),
    import('../src/editors/excalidraw/excalidrawAdapter.ts'),
  ])
  registerEditorAdapter(bpmnAdapter)
  registerEditorAdapter(excalidrawAdapter)
  // Without slidev-addon-diagram-js its sources are never requested, so Vite does not fail to resolve them.
  if (!SLIDEV_ADDON_EDITOR_HAS_DIAGRAM_JS) return
  const [{ diagramJsAdapter }, { DIAGRAM_JS_NOTATIONS }] = await Promise.all([
    import('../src/editors/diagram-js/diagramJsAdapter.ts'),
    import('../src/editors/diagram-js/notations.ts'),
  ])
  for (const notation of DIAGRAM_JS_NOTATIONS) registerEditorAdapter(diagramJsAdapter(notation))
})
