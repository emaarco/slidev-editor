/**
 * The slice of `@slidev/client` this workspace uses, for type checking only. `@slidev/client` ships its TypeScript
 * sources, which do not compile under this workspace's stricter flags; tsconfig maps the module here instead.
 * Keep in step with Slidev's `useNav`, `useDarkMode`, `lockShortcuts` and `state/storage.ts`.
 */
import type { ComputedRef, Ref } from 'vue'

export declare function useNav(): {
  readonly isPrintMode: ComputedRef<boolean>
  readonly isPresenter: ComputedRef<boolean>
  readonly isEmbedded: ComputedRef<boolean>
  readonly isNotesViewer: ComputedRef<boolean>
  openInEditor(url?: string): Promise<boolean>
}

export declare function useDarkMode(): { readonly isDark: Ref<boolean> }

export declare function lockShortcuts(): () => void

export declare const showEditor: Ref<boolean>
