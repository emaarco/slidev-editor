import { describe, expect, it } from 'vitest'
import { excalidrawFileOf } from '../../src/editors/excalidraw/excalidrawAdapter.ts'
import {
  excalidrawFormatOf,
  hasEmbeddedScene,
  svgExportSettingsOf,
} from '../../src/editors/excalidraw/excalidrawFiles.ts'

const element = {} as Element

describe('excalidrawFormatOf', () => {
  it('knows the scene formats and ignores plain SVGs', () => {
    expect(excalidrawFormatOf('/a.excalidraw')).toBe('json')
    expect(excalidrawFormatOf('/a.excalidraw.json')).toBe('json')
    expect(excalidrawFormatOf('resources/a.excalidraw.svg?raw')).toBe('svg')
    expect(excalidrawFormatOf('/a.svg')).toBeNull()
    expect(excalidrawFormatOf('/a.excalidraw.png')).toBeNull()
  })
})

describe('excalidrawFileOf', () => {
  it('reads Miragon layouts, Figure/InlineSvg, slidev-addon-excalidraw and <img>', () => {
    expect(
      excalidrawFileOf({ element, componentName: 'excalidraw', props: { diagram: 'resources/x/a.excalidraw.svg' } }),
    ).toBe('resources/x/a.excalidraw.svg')
    expect(excalidrawFileOf({ element, componentName: 'InlineSvg', props: { src: '/a.excalidraw.svg' } })).toBe(
      '/a.excalidraw.svg',
    )
    expect(excalidrawFileOf({ element, componentName: 'Excalidraw', props: { drawFilePath: './a.excalidraw' } })).toBe(
      './a.excalidraw',
    )
    expect(excalidrawFileOf({ element, componentName: null, props: { src: '/a.excalidraw.svg' } })).toBe(
      '/a.excalidraw.svg',
    )
    expect(excalidrawFileOf({ element, componentName: 'Figure', props: { src: '/photo.png' } })).toBeNull()
  })
})

describe('svgExportSettingsOf', () => {
  it('reads the preamble, a baked background and the export scale', () => {
    const svg =
      '<?xml version="1.0"?>\n<svg viewBox="0 0 200 100" width="400" height="200"><rect x="0" y="0" width="400" height="200" fill="#F9F7F7"></rect><!-- payload-type:application/vnd.excalidraw+json --></svg>'
    expect(svgExportSettingsOf(svg)).toEqual({ preamble: '<?xml version="1.0"?>\n', background: '#F9F7F7', scale: 2 })
    expect(hasEmbeddedScene(svg)).toBe(true)
  })

  it('treats an SVG without a full-canvas rect as transparent', () => {
    expect(
      svgExportSettingsOf(
        '<svg viewBox="0 0 10 10" width="10" height="10"><rect x="1" y="1" width="2" height="2" fill="#000"/></svg>',
      ),
    ).toEqual({
      preamble: '',
      background: null,
      scale: 1,
    })
  })
})
