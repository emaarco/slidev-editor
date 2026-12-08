/**
 * The HTTP contract between the addon's browser side and its dev-server side. Plain data on purpose: both sides
 * import these types, nothing else crosses the boundary.
 */

export const API_BASE = '__slidev-addon-editor'

export const ROUTES = {
  textResolve: `${API_BASE}/text/resolve`,
  textCommit: `${API_BASE}/text/commit`,
} as const

/** Identifies one rendered text on one slide. */
export interface TextTarget {
  /** 1-based slide number, as in the URL. */
  readonly slideNo: number
  /** The element's visible text before the edit. */
  readonly text: string
  /** Position of this element among the slide's editable elements that show the same text (0-based). */
  readonly occurrence: number
  /** How many editable elements on the slide show the same text. */
  readonly occurrenceCount: number
}

export interface TextCommitRequest extends TextTarget {
  readonly newText: string
}

/** Where a text lives, in words a person can check. */
export interface SourceLocation {
  /** Path relative to the deck root, with forward slashes. */
  readonly file: string
  /** 1-based line. */
  readonly line: number
  /** What kind of source holds the text, e.g. "Markdown heading" or "frontmatter `title`". */
  readonly kind: string
}

/** Lets the browser open the slide's source when an edit is refused. */
export interface SourceFallback {
  readonly absoluteFile: string
  readonly line: number
}

export type EditFailureReason = 'not-found' | 'ambiguous' | 'unsafe' | 'conflict' | 'forbidden' | 'invalid-request'

export interface EditFailure {
  readonly ok: false
  readonly reason: EditFailureReason
  readonly message: string
  readonly fallback?: SourceFallback
}

export type TextResolveResponse = { readonly ok: true; readonly location: SourceLocation } | EditFailure

export type TextCommitResponse = { readonly ok: true; readonly location: SourceLocation } | EditFailure
