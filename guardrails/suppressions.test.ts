import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readFixture } from './fixtureProject.ts'

const ROOT = join(import.meta.dirname, '..')
const DISABLE_COMMENT = /(?:oxlint|eslint)-disable/

function codeFiles(): string[] {
  return globSync('{packages,examples,e2e,scripts,tooling,types,guardrails}/**/*.{ts,mjs,cjs,vue}', {
    cwd: ROOT,
    exclude: (path) => /(^|\/)(node_modules|dist|fixtures)$/.test(path),
  })
}

describe('lint suppressions', () => {
  it('are found', () => {
    expect(readFixture('suppression/disable-comment.ts')).toMatch(DISABLE_COMMENT)
  })

  it('are not used: a finding is fixed in the code', () => {
    const files = codeFiles()
    expect(files).toContain('packages/editor/src/server/index.ts')
    expect(files.filter((file) => DISABLE_COMMENT.test(readFileSync(join(ROOT, file), 'utf8')))).toEqual([])
  })
})
