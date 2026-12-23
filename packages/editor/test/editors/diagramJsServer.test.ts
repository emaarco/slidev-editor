import type { Plugin } from 'vite'
import { describe, expect, it } from 'vitest'
import { diagramJsAssets, diagramJsInstalledFlag, findDiagramJs } from '../../src/editors/diagram-js/server.ts'

const defineOf = (plugin: Plugin) => (plugin.config as () => { define: Record<string, string> })().define

describe('the diagram-js editors on the dev server', () => {
  it('find slidev-addon-diagram-js where the workspace installs it', () => {
    expect(findDiagramJs()).toMatch(/node_modules\/slidev-addon-diagram-js\/package\.json$/)
  })

  it('tell the browser whether slidev-addon-diagram-js is installed', () => {
    expect(defineOf(diagramJsInstalledFlag('/deck/node_modules/slidev-addon-diagram-js/package.json'))).toEqual({
      SLIDEV_ADDON_EDITOR_HAS_DIAGRAM_JS: 'true',
    })
    expect(defineOf(diagramJsInstalledFlag(null))).toEqual({ SLIDEV_ADDON_EDITOR_HAS_DIAGRAM_JS: 'false' })
  })

  it('allow no diagram file in a deck without slidev-addon-diagram-js', () => {
    expect(diagramJsAssets(null)).toEqual([])
    expect(diagramJsAssets('/deck/node_modules/slidev-addon-diagram-js/package.json')).toHaveLength(2)
  })
})
