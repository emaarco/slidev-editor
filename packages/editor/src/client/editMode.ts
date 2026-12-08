import { useSessionStorage } from '@vueuse/core'

/**
 * Whether edit mode is on, shared by the nav button and the edit layer. Kept for the browser tab, so the reload
 * after saving a diagram returns to edit mode.
 */
export const editModeEnabled = useSessionStorage('slidev-addon-editor:enabled', false)
