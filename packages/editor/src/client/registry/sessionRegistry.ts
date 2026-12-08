import type { EditorAdapter } from '../../contract/EditorAdapter.ts'
import { EditorRegistry } from './EditorRegistry.ts'

/** The registry of this browser session. Editor addons reach it only through the two functions below. */
export const editorRegistry = new EditorRegistry()

/** Type helper for writing an adapter; returns it unchanged. */
export function defineEditorAdapter(adapter: EditorAdapter): EditorAdapter {
  return adapter
}

/**
 * Registers an editor and returns a function that unregisters it. Outside `slidev dev` it does nothing, so a
 * built deck never carries editors. An invalid adapter, a duplicate id or another contract version is refused with
 * an error in the console; the deck keeps running without that editor.
 */
export function registerEditorAdapter(adapter: EditorAdapter): () => void {
  if (!import.meta.env.DEV) return () => {}
  try {
    return editorRegistry.register(adapter)
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    return () => {}
  }
}
