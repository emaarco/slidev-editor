import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// The built-in editors are written like third-party addons, so each can later move into its own package unchanged.
const EDITORS = resolve(import.meta.dirname, '../src/editors')
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g

const editorFiles = readdirSync(EDITORS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .flatMap((editor) =>
    readdirSync(join(EDITORS, editor.name), { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.(ts|vue)$/.test(file))
      .map((file) => ({ editor: editor.name, path: join(EDITORS, editor.name, file) })),
  )

function importsOf(path: string): string[] {
  return [...readFileSync(path, 'utf8').matchAll(SPECIFIER)].map((match) => match[1] ?? '')
}

function forbiddenImportsOf({ editor, path }: { editor: string; path: string }): string[] {
  const api = path.endsWith('/server.ts') ? 'slidev-addon-editor/server' : 'slidev-addon-editor/contract'
  const leavesFolder = (specifier: string) =>
    relative(join(EDITORS, editor), resolve(path, '..', specifier)).startsWith('..')
  return importsOf(path).filter(
    (specifier) =>
      (specifier.startsWith('.') && leavesFolder(specifier)) ||
      (specifier.startsWith('slidev-addon-editor') && specifier !== api),
  )
}

describe('built-in editors', () => {
  it('are found', () => {
    expect(new Set(editorFiles.map((file) => file.editor))).toEqual(new Set(['bpmn', 'diagram-js', 'excalidraw']))
  })

  it.each(editorFiles.map((file) => [relative(EDITORS, file.path), file] as const))(
    '%s uses only its own folder and the public API',
    (_, file) => {
      expect(forbiddenImportsOf(file)).toEqual([])
    },
  )
})
