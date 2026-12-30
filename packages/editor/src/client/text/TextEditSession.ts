import type { SourceFallback, TextTarget } from '../../shared/protocol.ts'
import { containsTemplateSyntax, toVisibleText } from '../../shared/visibleText.ts'
import type { EditApi } from '../api/EditApi.ts'
import { type ActiveSlide, isExcludedFromText, isInline } from '../dom/slideDom.ts'
import { findTextElement, ownTextOf, textTargetOf } from '../dom/textElements.ts'
import type { SlidevBridge } from '../slidev/SlidevBridge.ts'
import type { Notifications } from '../notifications/Notifications.ts'

const HIDDEN_ATTRIBUTE = 'data-slidev-addon-editor-hidden'
const EDITING_ATTRIBUTE = 'data-slidev-addon-editor-editing'

export interface TextEditDependencies {
  readonly api: EditApi
  readonly bridge: SlidevBridge
  readonly notifications: Notifications
  readonly onEnd: () => void
}

/** The text block a person clicked, and where. */
export interface TextClick {
  readonly element: HTMLElement
  readonly slide: ActiveSlide
  readonly point: { readonly x: number; readonly y: number }
}

/** A click whose text the server has traced to its source. */
interface TracedClick extends TextClick {
  readonly target: TextTarget
  readonly unlockShortcuts: () => void
}

/**
 * Editing one text block on the slide. The rendered element stays untouched (Vue owns it): an editable copy takes its
 * place until the deck re-renders the slide from the saved source, so typing never corrupts what Vue manages.
 */
export class TextEditSession {
  private phase: 'editing' | 'saving' | 'ended' = 'editing'
  private readonly original: HTMLElement
  private readonly slide: ActiveSlide
  private readonly target: TextTarget
  private readonly unlockShortcuts: () => void
  private readonly copy: HTMLElement
  private readonly watcher: MutationObserver
  private readonly abort = new AbortController()

  private constructor(
    { element, slide, point, target, unlockShortcuts }: TracedClick,
    private readonly deps: TextEditDependencies,
  ) {
    this.original = element
    this.slide = slide
    this.target = target
    this.unlockShortcuts = unlockShortcuts
    this.copy = TextEditSession.editableCopyOf(element)
    element.after(this.copy)
    element.setAttribute(HIDDEN_ATTRIBUTE, '')
    this.watcher = this.watchOriginal(() => this.onOriginalChanged())
    this.listen()
    this.copy.focus()
    TextEditSession.placeCaret(this.copy, point)
  }

  /** Starts editing `element` if the server can trace its text to one place in the sources; otherwise explains why not. */
  static async start(
    { element, slide, point }: TextClick,
    deps: TextEditDependencies,
  ): Promise<TextEditSession | null> {
    // Locked from the click on: keys typed while the server answers must not page through the deck.
    const unlockShortcuts = deps.bridge.lockShortcuts()
    const target = textTargetOf(element, slide)
    const resolved = await deps.api.resolveText(target)
    // The slide may have re-rendered while the server answered (e.g. right after the previous save).
    const current = element.isConnected ? { element, slide } : findTextElement(target)
    if (!resolved.ok || !current) {
      if (!resolved.ok) TextEditSession.reportFailure(deps, resolved.message, resolved.fallback)
      else deps.notifications.show('info', 'The slide re-rendered while opening the text. Click it again.')
      unlockShortcuts()
      deps.onEnd()
      return null
    }
    return new TextEditSession({ ...current, point, target, unlockShortcuts }, deps)
  }

  get editing(): boolean {
    return this.phase === 'editing'
  }

  /** Writes the edit if the text changed; ends the session either way. */
  async commit(): Promise<void> {
    if (this.phase !== 'editing') return
    // A re-render can take focus away before the mutation is reported; never save on top of a changed slide.
    if (this.originalWasChanged()) return this.onOriginalChanged()
    const newText = toVisibleText(ownTextOf(this.copy))
    if (newText === this.target.text) return this.end()
    if (newText === '' || containsTemplateSyntax(newText)) {
      this.deps.notifications.show(
        'error',
        newText === ''
          ? 'Empty text is not saved. Remove the element in the source instead.'
          : '`{{` and `}}` cannot be typed in slide text.',
      )
      return this.end()
    }

    this.phase = 'saving'
    this.copy.setAttribute('contenteditable', 'false')
    this.copy.setAttribute(EDITING_ATTRIBUTE, 'saving')
    const result = await this.deps.api.commitText({ ...this.target, newText })
    if (!result.ok) {
      TextEditSession.reportFailure(this.deps, result.message, result.fallback)
      return this.end()
    }
    this.deps.notifications.show(
      'success',
      `Saved to ${result.location.file}:${result.location.line} (${result.location.kind}).`,
    )
    // Keep showing the typed text until the deck has re-rendered the slide from the saved file.
    await Promise.race([this.deps.bridge.slideUpdated(this.slide.no, 5000), this.originalChanged()])
    return this.end()
  }

  cancel(): void {
    if (this.phase === 'editing') this.end()
  }

  private end(): void {
    if (this.phase === 'ended') return
    this.phase = 'ended'
    this.abort.abort()
    this.watcher.disconnect()
    this.unlockShortcuts()
    this.copy.remove()
    this.original.removeAttribute(HIDDEN_ATTRIBUTE)
    this.deps.onEnd()
  }

  private originalWasChanged(): boolean {
    return (
      !this.original.isConnected ||
      !this.copy.isConnected ||
      toVisibleText(ownTextOf(this.original)) !== this.target.text
    )
  }

  private onOriginalChanged(): void {
    if (this.phase !== 'editing') return
    this.deps.notifications.show(
      'info',
      'The slide changed in its source while you were typing; your edit was discarded.',
    )
    this.end()
  }

  private originalChanged(): Promise<void> {
    return new Promise((resolve) => {
      const observer = this.watchOriginal(() => {
        observer.disconnect()
        resolve()
      })
      this.abort.signal.addEventListener('abort', () => observer.disconnect())
    })
  }

  /** Calls `onChange` when the rendered element's content changes or the element leaves the page (re-render). */
  private watchOriginal(onChange: () => void): MutationObserver {
    const observer = new MutationObserver((mutations) => {
      if (!this.original.isConnected || mutations.some((mutation) => this.original.contains(mutation.target)))
        onChange()
    })
    observer.observe(this.slide.root.parentElement ?? this.slide.root, {
      subtree: true,
      childList: true,
      characterData: true,
    })
    return observer
  }

  private listen(): void {
    const options = { signal: this.abort.signal }
    this.copy.addEventListener(
      'keydown',
      (event) => {
        event.stopPropagation()
        if (event.key === 'Escape') {
          event.preventDefault()
          this.cancel()
        } else if (event.key === 'Enter') {
          event.preventDefault()
          void this.commit()
        } else if ((event.metaKey || event.ctrlKey) && ['b', 'i', 'u'].includes(event.key.toLowerCase())) {
          event.preventDefault()
        }
      },
      options,
    )
    this.copy.addEventListener(
      'beforeinput',
      (event) => {
        if (event.inputType === 'insertParagraph' || event.inputType === 'insertLineBreak') event.preventDefault()
        if (event.inputType === 'insertFromPaste' || event.inputType === 'insertFromDrop') {
          event.preventDefault()
          const text = event.dataTransfer?.getData('text/plain') ?? ''
          TextEditSession.insertPlainText(text.replace(/\s+/g, ' '))
        }
      },
      options,
    )
    this.copy.addEventListener('blur', () => void this.commit(), options)
    this.slide.root.ownerDocument.addEventListener(
      'pointerdown',
      (event) => {
        if (!this.copy.contains(event.target as Node)) void this.commit()
      },
      { ...options, capture: true },
    )
  }

  /** A copy of `original` in which only its own text can be edited; nested blocks (a sub-list) stay read-only. */
  private static editableCopyOf(original: HTMLElement): HTMLElement {
    const copy = original.cloneNode(true) as HTMLElement
    const originals = [...original.querySelectorAll('*')]
    const copies = [...copy.querySelectorAll('*')]
    copies.forEach((element, index) => {
      const source = originals[index]
      if (source && (!isInline(source) || isExcludedFromText(source))) element.setAttribute('contenteditable', 'false')
      element.removeAttribute('id')
    })
    copy.removeAttribute('id')
    copy.removeAttribute(HIDDEN_ATTRIBUTE)
    copy.setAttribute('contenteditable', 'plaintext-only')
    copy.setAttribute(EDITING_ATTRIBUTE, 'editing')
    copy.setAttribute('spellcheck', 'true')
    return copy
  }

  private static placeCaret(element: HTMLElement, { x, y }: { x: number; y: number }): void {
    const selection = getSelection()
    if (!selection) return
    const position = document.caretPositionFromPoint?.(x, y)
    const range = document.createRange()
    if (position && element.contains(position.offsetNode)) {
      range.setStart(position.offsetNode, position.offset)
    } else {
      range.selectNodeContents(element)
      range.collapse(false)
    }
    range.collapse(true)
    selection.removeAllRanges()
    selection.addRange(range)
  }

  private static insertPlainText(text: string): void {
    const selection = getSelection()
    if (!selection?.rangeCount) return
    const range = selection.getRangeAt(0)
    range.deleteContents()
    const node = document.createTextNode(text)
    range.insertNode(node)
    range.setStartAfter(node)
    range.collapse(true)
    selection.removeAllRanges()
    selection.addRange(range)
  }

  private static reportFailure(
    deps: TextEditDependencies,
    message: string,
    fallback: SourceFallback | undefined,
  ): void {
    deps.notifications.show(
      'error',
      message,
      fallback
        ? [
            { label: 'Open in IDE', run: () => deps.bridge.openInIde(fallback) },
            { label: 'Show Slidev editor', run: () => deps.bridge.showSideEditor() },
          ]
        : [],
    )
  }
}
