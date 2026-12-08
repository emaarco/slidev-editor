import { defineAppSetup } from '@slidev/types'

export default defineAppSetup(async () => {
  // Only in `slidev dev`: in a built deck this branch, the contract and the adapters are dropped.
  if (!import.meta.env.DEV) return
  const [{ registerEditorAdapter }, { diagramJsAdapter }, { DIAGRAM_JS_NOTATIONS }] = await Promise.all([
    import('slidev-addon-editor/contract'),
    import('../src/diagramJsAdapter.ts'),
    import('../src/notations.ts'),
  ])
  for (const notation of DIAGRAM_JS_NOTATIONS) registerEditorAdapter(diagramJsAdapter(notation))
})
