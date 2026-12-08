import { allowEditableAssets } from 'slidev-addon-editor/server'

/** Lets the dev server read and write `.bpmn` files for the BPMN editor. */
export const bpmnAssets = () => allowEditableAssets('bpmn', ['.bpmn'])
