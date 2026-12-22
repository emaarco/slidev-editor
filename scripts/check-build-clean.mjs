// Fails when the demo deck's production build carries anything of the edit mode: the endpoints, the editor
// window, the registry or an editor library. Run after `slidev build` (npm run build does).
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const DIST = new URL('../examples/demo/dist/', import.meta.url).pathname
const FORBIDDEN = [
  '__slidev-addon-editor/',
  'sae-window',
  'registerEditorAdapter',
  'diagram-js-wardley-map',
  '[slidev-addon-editor]',
  'bpmn-js/lib/Modeler',
  '@excalidraw/excalidraw',
  'data-slidev-addon-editor',
]

async function* files(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* files(path)
    else if (/\.(js|css|html)$/.test(entry.name)) yield path
  }
}

const findings = []
for await (const file of files(DIST)) {
  const content = await readFile(file, 'utf8')
  for (const marker of FORBIDDEN) if (content.includes(marker)) findings.push(`${file.slice(DIST.length)}: ${marker}`)
}
if (findings.length > 0) {
  console.error(`The production build contains edit-mode code:\n${findings.join('\n')}`)
  process.exit(1)
}
console.log('Production build is free of edit-mode code.')
