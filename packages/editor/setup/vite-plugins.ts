import type { ResolvedSlidevOptions } from '@slidev/types'
import { bpmnAssets } from '../src/editors/bpmn/server.ts'
import { diagramJsAssets, diagramJsInstalledFlag, findDiagramJs } from '../src/editors/diagram-js/server.ts'
import { excalidrawAssets } from '../src/editors/excalidraw/server.ts'
import { editorPlugin } from '../src/server/index.ts'

/**
 * Slidev calls this with its resolved options, which carry the parsed slides and their source files. Editing is
 * offered in `slidev dev` only, and not at all when the deck sets `editor: false`.
 */
export default (options: ResolvedSlidevOptions) => {
  const diagramJs = findDiagramJs()
  const installedFlags = [diagramJsInstalledFlag(diagramJs)]
  if (options.mode !== 'dev' || !options.data.config.editor) return installedFlags
  return [...installedFlags, editorPlugin(options), bpmnAssets(), excalidrawAssets(), ...diagramJsAssets(diagramJs)]
}
