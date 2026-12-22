/**
 * The editor contract, version 1: how an addon offers a specialised editor (a BPMN modeler, Excalidraw, …) for a
 * component instance on a slide. The host (this addon) finds the instance, loads and saves its file, and owns the
 * window; the adapter only matches instances and runs its editor inside the container it is given.
 *
 * Plain types and no runtime state, so an adapter depends on nothing but this module.
 */

export const EDITOR_CONTRACT_VERSION = 1

/**
 * Something rendered on the slide that an adapter may claim: a Vue component instance (`componentName` and its
 * resolved `props`) or a plain element (`componentName` null, `props` its attributes). The host offers the
 * candidates from the clicked element outwards; the innermost one an adapter claims wins.
 */
export interface EditCandidate {
  readonly element: Element
  /** `Bpmn`, `Figure`, a layout name such as `excalidraw`, or null for a plain element. */
  readonly componentName: string | null
  readonly props: Readonly<Record<string, unknown>>
}

/** The file an adapter wants to edit, as the URL the deck serves it at (`/diagrams/order.bpmn`). */
export interface EditableAsset {
  /**
   * A root-relative URL (`/x.bpmn`) or a path relative to the deck's base (`resources/x.svg`), as a component prop
   * usually holds it. The host resolves it against `import.meta.env.BASE_URL`. Absolute URLs are refused.
   */
  readonly url: string
}

export interface EditorContext {
  /** Empty element sized to the editor area. Mount into it; the host removes it after `destroy()`. */
  readonly container: HTMLElement
  /** The file being edited: its served URL, its path in the deck, and its current contents. */
  readonly asset: {
    readonly url: string
    readonly file: string
    readonly content: string
  }
  /** The candidate `match` claimed: the component instance with its props (e.g. an `engine` to configure the editor). */
  readonly candidate: EditCandidate
  readonly colorScheme: 'light' | 'dark'
  /** Aborted when the host closes the editor; stop pending work when it fires. */
  readonly signal: AbortSignal
  /** Tell the host whether there are unsaved changes; it asks before discarding them. */
  readonly setDirty: (dirty: boolean) => void
  /** Ask the host to save now (e.g. from the editor's own Ctrl/Cmd+S). The host calls `serialize()`. */
  readonly requestSave: () => void
}

export interface EditorInstance {
  /** The complete new file contents. May throw; the host then reports the error and keeps the editor open. */
  serialize(): string | Promise<string>
  /** Optional: called after the host wrote the content from the last `serialize()` to disk. */
  saved?(): void
  /** Release everything `mount` created. Called exactly once, also after errors. */
  destroy(): void
}

export interface EditorAdapter {
  /** Must be `EDITOR_CONTRACT_VERSION`; the host refuses adapters written for another version. */
  readonly contractVersion: typeof EDITOR_CONTRACT_VERSION
  /** Unique, stable id such as `bpmn` or `acme-charts`. */
  readonly id: string
  /** Shown on the slide and in the editor window: "BPMN modeler". */
  readonly label: string
  /**
   * Higher wins when several adapters claim the same candidate (default 0). Ties go to the adapter registered first.
   * Built-in editors use 0; use a higher value to take over a component from them.
   */
  readonly priority?: number
  /**
   * The asset this candidate shows, or null if this adapter does not edit it. Called often (on hover), so it must be
   * cheap and free of side effects. Throwing counts as null.
   */
  match(candidate: EditCandidate): EditableAsset | null
  /** Mount the editor for a matched asset. Rejecting or throwing closes the window with the error shown. */
  mount(context: EditorContext): EditorInstance | Promise<EditorInstance>
}
