import { defineAppSetup } from '@slidev/types'

export default defineAppSetup(async () => {
  // Only in `slidev dev`: in a built deck this branch, the contract and the editors (bpmn-js, Excalidraw with React)
  // are dropped.
  if (!import.meta.env.DEV) return
  const [{ registerEditorAdapter }, { bpmnAdapter }, { excalidrawAdapter }] = await Promise.all([
    import('../src/contract/index.ts'),
    import('../src/editors/bpmn/bpmnAdapter.ts'),
    import('../src/editors/excalidraw/excalidrawAdapter.ts'),
  ])
  registerEditorAdapter(bpmnAdapter)
  registerEditorAdapter(excalidrawAdapter)
})
