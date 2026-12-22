import { allowEditableAssets } from 'slidev-addon-editor/server'

/** The files of slidev-addon-diagram-js' notations; kept in step with `notations.ts` (a test checks it). */
export const DIAGRAM_JS_EXTENSIONS = ['.bpmn', '.dmn', '.owm', '.wmap', '.tt', '.ttm.json', '.storm']

/** Lets the dev server read and write the diagram files these editors open. */
export const diagramJsAssets = () => allowEditableAssets('diagram-js', DIAGRAM_JS_EXTENSIONS)
