import { defineAppSetup } from '@slidev/types'

export default defineAppSetup(async () => {
  // Only in `slidev dev`: in a built deck this branch, the contract and the editor are dropped.
  if (!import.meta.env.DEV) return
  const [{ registerEditorAdapter }, { textFileAdapter }] = await Promise.all([
    import('slidev-addon-editor/contract'),
    import('../src/textFileAdapter.ts'),
  ])
  registerEditorAdapter(textFileAdapter)
})
