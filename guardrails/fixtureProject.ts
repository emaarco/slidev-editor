import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..')

/**
 * A temporary project made of one fixture folder and this repository's own configuration. The fixtures mirror the
 * repository's paths, so the path-based rules apply to them as they do to the real code.
 */
export class FixtureProject {
  private readonly folder = realpathSync(mkdtempSync(join(tmpdir(), 'guardrail-fixtures-')))

  constructor(fixture: string, configuration: readonly string[]) {
    cpSync(join(ROOT, 'guardrails/fixtures', fixture), this.folder, { recursive: true })
    for (const path of configuration) cpSync(join(ROOT, path), join(this.folder, path), { recursive: true })
    symlinkSync(join(ROOT, 'node_modules'), join(this.folder, 'node_modules'), 'dir')
  }

  /** What `tool` (a binary of this repository) reports as JSON. */
  run(tool: string, args: readonly string[]): unknown {
    const { stdout, stderr } = spawnSync(join(ROOT, 'node_modules/.bin', tool), args, {
      cwd: this.folder,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    })
    if (!stdout) throw new Error(`${tool} reported nothing: ${stderr}`)
    return JSON.parse(stdout) as unknown
  }

  remove(): void {
    rmSync(this.folder, { recursive: true, force: true })
  }
}

export function readFixture(path: string): string {
  return readFileSync(join(ROOT, 'guardrails/fixtures', path), 'utf8')
}
