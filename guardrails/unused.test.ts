import { expect, it } from 'vitest'
import { FixtureProject } from './fixtureProject.ts'

interface Issue {
  readonly file: string
  readonly files?: readonly { readonly name: string }[]
  readonly dependencies?: readonly { readonly name: string }[]
  readonly exports?: readonly { readonly name: string }[]
}

it('knip reports an unused file, export and dependency', () => {
  const project = new FixtureProject('unused', ['knip.jsonc'])
  const { issues } = project.run('knip', ['--reporter', 'json', '--no-config-hints']) as {
    readonly issues: readonly Issue[]
  }
  project.remove()
  const found = issues.flatMap(({ files = [], dependencies = [], exports = [] }) =>
    [...files, ...dependencies, ...exports].map(({ name }) => name),
  )
  expect(found.toSorted()).toEqual(['packages/editor/src/unusedFile.ts', 'unused', 'yaml'])
}, 30_000)
