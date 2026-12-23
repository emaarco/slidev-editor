import { createRequire } from 'node:module'
import type { Plugin } from 'vite'
import { allowEditableAssets } from 'slidev-addon-editor/server'

/** The files of slidev-addon-diagram-js' notations; kept in step with `notations.ts` (a test checks it). */
export const DIAGRAM_JS_EXTENSIONS = ['.bpmn', '.dmn', '.owm', '.wmap', '.tt', '.ttm.json', '.storm']

/** The global `setup/main.ts` reads to register these editors only in a deck that has slidev-addon-diagram-js. */
const DIAGRAM_JS_INSTALLED_FLAG = 'SLIDEV_ADDON_EDITOR_HAS_DIAGRAM_JS'

/** The renderers whose stylesheets `notations.ts` loads; they come with slidev-addon-diagram-js, not with this addon. */
const RENDERER_PACKAGE = /^@miragon\/(wardley|team-topologies|event-storming)-renderer\//

/**
 * The `package.json` of slidev-addon-diagram-js as this addon resolves it, or `null`: it is an optional peer
 * dependency, present only when the deck installs it.
 */
export function findDiagramJs(): string | null {
  try {
    return createRequire(import.meta.url).resolve('slidev-addon-diagram-js/package.json')
  } catch {
    return null
  }
}

/** Tells the browser whether slidev-addon-diagram-js is installed; also for builds and `editor: false`. */
export function diagramJsInstalledFlag(diagramJs: string | null = findDiagramJs()): Plugin {
  return {
    name: 'slidev-addon-editor:diagram-js-installed',
    config: () => ({ define: { [DIAGRAM_JS_INSTALLED_FLAG]: JSON.stringify(diagramJs !== null) } }),
  }
}

/**
 * Lets the dev server read and write the diagram files these editors open, and resolves the renderers' stylesheets
 * from slidev-addon-diagram-js. Without that addon there is nothing to edit, so nothing is allowed.
 */
export function diagramJsAssets(diagramJs: string | null = findDiagramJs()): Plugin[] {
  if (diagramJs === null) return []
  return [allowEditableAssets('diagram-js', DIAGRAM_JS_EXTENSIONS), rendererStylesFrom(diagramJs)]
}

function rendererStylesFrom(diagramJs: string): Plugin {
  return {
    name: 'slidev-addon-editor:diagram-js-renderers',
    apply: 'serve',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!RENDERER_PACKAGE.test(source) || !importer?.endsWith('/editors/diagram-js/notations.ts')) return null
      return this.resolve(source, diagramJs, { skipSelf: true })
    },
  }
}
