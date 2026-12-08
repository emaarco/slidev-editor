/**
 * Public API for editor addons: `import { defineEditorAdapter, registerEditorAdapter } from
 * 'slidev-addon-editor/contract'`. Everything else in this package is internal.
 */
export {
  EDITOR_CONTRACT_VERSION,
  type EditableAsset,
  type EditCandidate,
  type EditorAdapter,
  type EditorContext,
  type EditorInstance,
} from './EditorAdapter.ts'
export { defineEditorAdapter, registerEditorAdapter } from '../client/registry/sessionRegistry.ts'
