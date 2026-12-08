import { defineEditorAdapter, EDITOR_CONTRACT_VERSION } from 'slidev-addon-editor/contract'

/** Edits the file behind a <TextFile> in a plain textarea. */
export const textFileAdapter = defineEditorAdapter({
  contractVersion: EDITOR_CONTRACT_VERSION,
  id: 'text-file',
  label: 'Text editor',
  // Which component instance, which file: <TextFile src="/hello.txt" /> → /hello.txt
  match: (candidate) =>
    candidate.componentName === 'TextFile' && typeof candidate.props.src === 'string'
      ? { url: candidate.props.src }
      : null,
  mount({ container, asset, setDirty }) {
    const textarea = document.createElement('textarea')
    textarea.value = asset.content
    textarea.style.cssText = 'position:absolute;inset:0;width:100%;padding:16px;font:16px/1.5 monospace;border:0'
    textarea.addEventListener('input', () => setDirty(textarea.value !== asset.content))
    container.append(textarea)
    textarea.focus()
    return {
      serialize: () => textarea.value,
      destroy: () => textarea.remove(),
    }
  },
})
