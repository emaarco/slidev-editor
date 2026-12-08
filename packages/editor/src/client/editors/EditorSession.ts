import { shallowReactive } from 'vue'
import type { EditorContext, EditorInstance } from '../../contract/EditorAdapter.ts'
import type { EditApi } from '../api/EditApi.ts'
import type { AdapterMatch } from '../registry/EditorRegistry.ts'
import type { Notifications } from '../ui/Notifications.ts'
import { resolveAssetUrl } from './resolveAssetUrl.ts'

export type EditorPhase = 'loading' | 'open' | 'saving' | 'conflict' | 'failed' | 'closed'

/**
 * The host side of one editor window: loads the file, mounts the adapter's editor, saves through the dev server
 * with conflict detection, and tears everything down. Adapters see only `EditorContext`.
 */
export class EditorSession {
  readonly state = shallowReactive({ phase: 'loading' as EditorPhase, dirty: false, file: '', error: '' })
  readonly label: string
  private instance: EditorInstance | null = null
  private baseHash = ''
  private savedOnce = false
  private closeAfterSave = false
  private readonly abort = new AbortController()

  constructor(
    private readonly match: AdapterMatch,
    private readonly api: EditApi,
    private readonly notifications: Notifications,
    private readonly colorScheme: 'light' | 'dark',
    private readonly onClosed: (saved: boolean) => void,
  ) {
    this.label = match.adapter.label
  }

  async open(container: HTMLElement): Promise<void> {
    const url = resolveAssetUrl(this.match.asset.url)
    if (!url) return this.fail('The component points at a file outside this deck.')
    const document = await this.api.readAsset(url)
    if (!document.ok) return this.fail(document.message)
    if (this.isClosed()) return

    this.baseHash = document.hash
    this.state.file = document.file
    const context: EditorContext = {
      container,
      asset: { url: document.url, file: document.file, content: document.content },
      candidate: this.match.candidate,
      colorScheme: this.colorScheme,
      signal: this.abort.signal,
      setDirty: (dirty) => {
        if (this.state.phase !== 'closed') this.state.dirty = dirty
      },
      requestSave: () => void this.save(false, false),
    }
    try {
      this.instance = await this.match.adapter.mount(context)
    } catch (error) {
      return this.fail(`${this.label} could not open the file: ${EditorSession.describe(error)}`)
    }
    if (this.isClosed()) return this.destroyInstance()
    this.state.phase = 'open'
  }

  /**
   * Saves the editor's content, and closes the window afterwards when `close` is set (the Save button; Cmd/Ctrl+S
   * and the adapter's `requestSave` keep it open). On a conflict the window asks before `save(true)` overwrites, with
   * the same intent to close.
   */
  async save(force = false, close = this.closeAfterSave): Promise<void> {
    if (!this.instance || (this.state.phase !== 'open' && this.state.phase !== 'conflict')) return
    this.closeAfterSave = close
    this.state.phase = 'saving'
    let content: string
    try {
      content = await this.instance.serialize()
    } catch (error) {
      this.state.phase = 'open'
      this.notifications.show('error', `${this.label} could not produce the file: ${EditorSession.describe(error)}`)
      return
    }
    const result = await this.api.writeAsset({
      url: resolveAssetUrl(this.match.asset.url)!,
      content,
      baseHash: this.baseHash,
      force,
    })
    if (result.ok) {
      this.baseHash = result.hash
      this.savedOnce = true
      this.state.dirty = false
      this.state.phase = 'open'
      this.instance.saved?.()
      this.notifications.show('success', `Saved ${result.file}.`)
      if (close) this.close(true)
    } else if (result.reason === 'conflict') {
      this.state.phase = 'conflict'
    } else {
      this.state.phase = 'open'
      this.notifications.show('error', result.message)
    }
  }

  /** Leaves the conflict without saving; the editor keeps the person's changes. */
  keepEditing(): void {
    if (this.state.phase === 'conflict') this.state.phase = 'open'
  }

  /** Closes the window. With unsaved changes it asks first unless `discard` is set. */
  close(discard = false): boolean {
    if (
      this.state.dirty &&
      !discard &&
      !window.confirm(`Discard the unsaved changes in ${this.state.file || 'this file'}?`)
    )
      return false
    this.state.phase = 'closed'
    this.abort.abort()
    this.destroyInstance()
    this.onClosed(this.savedOnce)
    return true
  }

  /** Whether the window was closed meanwhile (the person may close it while the file loads). */
  private isClosed(): boolean {
    return this.state.phase === 'closed'
  }

  private destroyInstance(): void {
    try {
      this.instance?.destroy()
    } catch (error) {
      console.warn(`[slidev-addon-editor] ${this.label} failed to clean up:`, error)
    }
    this.instance = null
  }

  private fail(message: string): void {
    this.state.phase = 'failed'
    this.state.error = message
  }

  private static describe(error: unknown): string {
    return error instanceof Error ? error.message : String(error)
  }
}
