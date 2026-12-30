import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readFixture } from './fixtureProject.ts'

const PUBLISHED_MANIFEST = join(import.meta.dirname, '../packages/editor/package.json')
const EXACT_VERSION = /^[=v\s]*\d+\.\d+\.\d+(?:[-+][\w.+-]+)?\s*$/

function exactPeers(manifest: string): string[] {
  const { peerDependencies } = JSON.parse(manifest) as { readonly peerDependencies: Readonly<Record<string, string>> }
  return Object.entries(peerDependencies)
    .filter(([, version]) => EXACT_VERSION.test(version))
    .map(([name, version]) => `${name}@${version}`)
}

describe('exact peer dependency versions', () => {
  it('are found, and ranges are allowed', () => {
    expect(exactPeers(readFixture('peer-dependencies/package.json'))).toEqual([
      'exact@3.5.48',
      'exact-with-equals@=3.5.48',
      'exact-prerelease@3.6.0-beta.1',
    ])
  })

  it('are not published: a deck may use any compatible version', () => {
    expect(exactPeers(readFileSync(PUBLISHED_MANIFEST, 'utf8'))).toEqual([])
  })
})
