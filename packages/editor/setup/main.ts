import { defineAppSetup } from '@slidev/types'

export default defineAppSetup(async () => {
  // Only in `slidev dev`: in a built deck this branch, the contract and the editors (bpmn-js, Excalidraw with React,
  // the diagram-js modelers) are dropped.
  if (!import.meta.env.DEV) return
  const [
    { registerEditorAdapter },
    { bpmnAdapter },
    { excalidrawAdapter },
    { diagramJsAdapter },
    { DIAGRAM_JS_NOTATIONS },
  ] = await Promise.all([
    import('../src/contract/index.ts'),
    import('../src/editors/bpmn/bpmnAdapter.ts'),
    import('../src/editors/excalidraw/excalidrawAdapter.ts'),
    import('../src/editors/diagram-js/diagramJsAdapter.ts'),
    import('../src/editors/diagram-js/notations.ts'),
  ])
  registerEditorAdapter(bpmnAdapter)
  registerEditorAdapter(excalidrawAdapter)
  for (const notation of DIAGRAM_JS_NOTATIONS) registerEditorAdapter(diagramJsAdapter(notation))
})
