import { defineEditorAdapter, EDITOR_CONTRACT_VERSION, type EditCandidate } from 'slidev-addon-editor/contract'
import { excalidrawFormatOf, URL_PROPS } from './excalidrawFiles.ts'

/** The Excalidraw file a candidate shows, from a component prop or an `<img src>`. */
export function excalidrawFileOf(candidate: EditCandidate): string | null {
  for (const name of URL_PROPS) {
    const value = candidate.props[name]
    if (typeof value === 'string' && excalidrawFormatOf(value)) return value
  }
  return null
}

/** Opens drawings in Excalidraw itself (the `@excalidraw/excalidraw` React component). */
export const excalidrawAdapter = defineEditorAdapter({
  contractVersion: EDITOR_CONTRACT_VERSION,
  id: 'excalidraw',
  label: 'Excalidraw',
  match(candidate) {
    const url = excalidrawFileOf(candidate)
    return url ? { url } : null
  },
  async mount(context) {
    const { ExcalidrawEditor } = await import('./ExcalidrawEditor.ts')
    return ExcalidrawEditor.mount(context, excalidrawFormatOf(context.asset.file) ?? 'json')
  },
})
