import '@excalidraw/excalidraw/index.css'
import {
  Excalidraw,
  exportToSvg,
  getSceneVersion,
  loadFromBlob,
  MIME_TYPES,
  serializeAsJSON,
} from '@excalidraw/excalidraw'
import { createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { EditorContext, EditorInstance } from 'slidev-addon-editor/contract'
import {
  type ExcalidrawFormat,
  hasEmbeddedScene,
  type SvgExportSettings,
  svgExportSettingsOf,
} from './excalidrawFiles.ts'

type ExcalidrawApi = Parameters<NonNullable<Parameters<typeof Excalidraw>[0]['excalidrawAPI']>>[0]
type Scene = Awaited<ReturnType<typeof loadFromBlob>>

/** One mounted Excalidraw: reads the scene from the file, writes it back in the same format. */
export class ExcalidrawEditor implements EditorInstance {
  /**
   * Scene version the file on disk corresponds to. Excalidraw bumps element versions while it restores a scene and
   * loads fonts, so the baseline is taken when the person first touches the canvas, not when it mounts.
   */
  private savedVersion: number | null = null
  private serializedVersion = 0

  private constructor(
    private readonly root: Root,
    private readonly api: ExcalidrawApi,
    private readonly file: { readonly format: ExcalidrawFormat; readonly svgSettings: SvgExportSettings },
  ) {}

  private takeBaseline(): void {
    this.savedVersion ??= getSceneVersion(this.api.getSceneElements())
  }

  private isDirty(elements: Parameters<typeof getSceneVersion>[0]): boolean {
    return this.savedVersion !== null && getSceneVersion(elements) !== this.savedVersion
  }

  static async mount(context: EditorContext, format: ExcalidrawFormat): Promise<ExcalidrawEditor> {
    const { asset, container, colorScheme, setDirty } = context
    if (format === 'svg' && !hasEmbeddedScene(asset.content)) {
      throw new Error(`${asset.file} has no Excalidraw scene embedded. Export it from Excalidraw with "Embed scene".`)
    }
    const scene = await ExcalidrawEditor.loadScene(asset.content, format)
    const host = document.createElement('div')
    host.style.cssText = 'position:absolute;inset:0'
    container.append(host)

    const root = createRoot(host)
    let editor: ExcalidrawEditor | null = null
    const api = await new Promise<ExcalidrawApi>((resolve) => {
      root.render(
        createElement(Excalidraw, {
          initialData: {
            elements: scene.elements,
            appState: { ...scene.appState, collaborators: new Map() },
            files: scene.files,
            scrollToContent: true,
          },
          theme: colorScheme,
          excalidrawAPI: resolve,
          onChange: (elements) => {
            if (editor) setDirty(editor.isDirty(elements))
          },
        }),
      )
    })
    editor = new ExcalidrawEditor(root, api, { format, svgSettings: svgExportSettingsOf(asset.content) })
    const baseline = (): void => editor?.takeBaseline()
    host.addEventListener('pointerdown', baseline, { capture: true, signal: context.signal })
    host.addEventListener('keydown', baseline, { capture: true, signal: context.signal })
    return editor
  }

  async serialize(): Promise<string> {
    const elements = this.api.getSceneElements()
    const appState = this.api.getAppState()
    const files = this.api.getFiles()
    let content: string
    if (this.file.format === 'json') {
      content = serializeAsJSON(elements, appState, files, 'local')
    } else {
      const { preamble, background, scale } = this.file.svgSettings
      const svg = await exportToSvg({
        elements,
        appState: {
          ...appState,
          exportEmbedScene: true,
          exportWithDarkMode: false,
          exportBackground: background !== null,
          viewBackgroundColor: background ?? appState.viewBackgroundColor,
          exportScale: scale,
        },
        files,
      })
      content = `${preamble}${svg.outerHTML}\n`
    }
    this.serializedVersion = getSceneVersion(elements)
    return content
  }

  saved(): void {
    this.savedVersion = this.serializedVersion
  }

  destroy(): void {
    this.root.unmount()
  }

  private static loadScene(content: string, format: ExcalidrawFormat): Promise<Scene> {
    const type = format === 'svg' ? MIME_TYPES.svg : MIME_TYPES.excalidraw
    return loadFromBlob(new Blob([content], { type }), null, null)
  }
}
