import { lockShortcuts, useNav } from '@slidev/client'
// Internal Slidev state (not exported from `@slidev/client`): whether the side editor is open. Kept in this one
// module so a change in Slidev breaks one function, not the addon.
import { showEditor } from '@slidev/client/state/storage.ts'
import type { SourceFallback } from '../../shared/protocol.ts'
import { isLoopbackHost } from '../../shared/loopback.ts'

/** Everything this addon asks of Slidev's client, in one place. */
export class SlidevBridge {
  private readonly nav = useNav()

  /**
   * Edit mode is offered in the play view of `slidev dev` only: not in presenter, print/export or embedded views, and
   * not on other machines (`slidev --remote` viewers), whose saves the dev server would refuse anyway.
   */
  isEditableView(): boolean {
    const { isPrintMode, isPresenter, isEmbedded, isNotesViewer } = this.nav
    return (
      import.meta.env.DEV &&
      isLoopbackHost(location.hostname) &&
      !isPrintMode.value &&
      !isPresenter.value &&
      !isEmbedded.value &&
      !isNotesViewer.value
    )
  }

  /** Stops Slidev's keyboard shortcuts (Space, arrows) while text is typed; returns the unlock function. */
  lockShortcuts(): () => void {
    return lockShortcuts()
  }

  openInIde(fallback: SourceFallback): void {
    void this.nav.openInEditor(`${fallback.absoluteFile}:${fallback.line}`)
  }

  showSideEditor(): void {
    showEditor.value = true
  }

  /** Resolves when Slidev hot-updates slide `no` (after a file change), or after `timeoutMs`. */
  slideUpdated(no: number, timeoutMs: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(done, timeoutMs)
      const listener = (payload: { no?: number }) => {
        if (payload?.no === no) done()
      }
      import.meta.hot?.on('slidev:update-slide', listener)
      function done(): void {
        clearTimeout(timer)
        import.meta.hot?.off('slidev:update-slide', listener)
        resolve()
      }
    })
  }
}
