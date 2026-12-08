import type { ResolvedSlidevOptions } from '@slidev/types'
import { allowEditableAssets } from 'slidev-addon-editor/server'

/** The files of slidev-addon-diagram-js' notations; kept in step with `src/notations.ts` (a test checks it). */
export const DIAGRAM_JS_EXTENSIONS = ['.bpmn', '.dmn', '.owm', '.wmap', '.tt', '.ttm.json', '.storm']

/** Lets the dev server read and write the diagram files these editors open. */
export default (options: ResolvedSlidevOptions) =>
  options.mode === 'dev' ? [allowEditableAssets('diagram-js', DIAGRAM_JS_EXTENSIONS)] : []
