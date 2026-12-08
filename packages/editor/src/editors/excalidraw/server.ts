import { allowEditableAssets } from 'slidev-addon-editor/server'

/** Lets the dev server read and write Excalidraw files for the Excalidraw editor. */
export const excalidrawAssets = () =>
  allowEditableAssets('excalidraw', ['.excalidraw', '.excalidraw.json', '.excalidraw.svg'])
