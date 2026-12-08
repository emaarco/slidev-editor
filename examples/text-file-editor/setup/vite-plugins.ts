import type { ResolvedSlidevOptions } from '@slidev/types'
import { allowEditableAssets } from 'slidev-addon-editor/server'

// The browser side may only ask; the dev server decides. This allows .txt files for this editor.
export default (options: ResolvedSlidevOptions) =>
  options.mode === 'dev' ? [allowEditableAssets('text-file', ['.txt'])] : []
