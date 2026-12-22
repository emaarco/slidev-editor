/** The Excalidraw file formats this editor reads and writes. */
export type ExcalidrawFormat = 'svg' | 'json'

const EXCALIDRAW_FILE = /\.excalidraw(\.json|\.svg)?(?:[?#].*)?$/i

/** The format of an Excalidraw file URL, or null for anything else (a plain `.svg` has no scene to edit). */
export function excalidrawFormatOf(url: string): ExcalidrawFormat | null {
  const match = EXCALIDRAW_FILE.exec(url)
  if (!match) return null
  return match[1]?.toLowerCase() === '.svg' ? 'svg' : 'json'
}

/** Whether an SVG carries an Excalidraw scene (Excalidraw's "Embed scene" export). */
export function hasEmbeddedScene(svg: string): boolean {
  return svg.includes('payload-type:application/vnd.excalidraw+json')
}

/** Props that hold the drawing's URL in known components: Miragon's layout and `Figure`, `InlineSvg`, slidev-addon-excalidraw. */
export const URL_PROPS = ['src', 'diagram', 'drawFilePath', 'image', 'href'] as const

/** How an `.excalidraw.svg` was exported, so a save writes it the same way (decks may rely on a baked background). */
export interface SvgExportSettings {
  /** Text before `<svg` (XML declaration, doctype), kept as it was. */
  readonly preamble: string
  /** Colour of a full-canvas background rectangle, or null for a transparent export. */
  readonly background: string | null
  /** Ratio of the `width` attribute to the viewBox width (Excalidraw's export scale). */
  readonly scale: number
}

export function svgExportSettingsOf(svg: string): SvgExportSettings {
  const start = svg.indexOf('<svg')
  const tag = /<svg\b[^>]*>/.exec(svg)?.[0] ?? ''
  return {
    preamble: start > 0 ? svg.slice(0, start) : '',
    background: backgroundOf(svg, tag),
    scale: exportScaleOf(tag),
  }
}

function backgroundOf(svg: string, tag: string): string | null {
  const width = /\bwidth="([\d.]+)"/.exec(tag)?.[1]
  const height = /\bheight="([\d.]+)"/.exec(tag)?.[1]
  if (!width || !height) return null
  const canvas = new RegExp(`<rect x="0" y="0" width="${width}" height="${height}"[^>]*\\bfill="(#[\\da-fA-F]{3,8})"`)
  return canvas.exec(svg)?.[1] ?? null
}

function exportScaleOf(tag: string): number {
  const width = /\bwidth="([\d.]+)"/.exec(tag)?.[1]
  const viewBoxWidth = /\bviewBox="[\d.-]+ [\d.-]+ ([\d.]+) [\d.]+"/.exec(tag)?.[1]
  if (!width || !viewBoxWidth) return 1
  const scale = Math.round((Number(width) / Number(viewBoxWidth)) * 100) / 100
  return Number.isFinite(scale) && scale > 0 ? scale : 1
}
