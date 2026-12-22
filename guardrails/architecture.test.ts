import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { FixtureProject } from './fixtureProject.ts'

const SRC = 'packages/editor/src'

/** One planted import per rule of `.dependency-cruiser.cjs`, or several where a rule guards several boundaries. */
const RULE_BY_FIXTURE: Readonly<Record<string, string>> = {
  [`${SRC}/client/api/cycleFirst.ts`]: 'no-cycles',
  [`${SRC}/shared/importsClient.ts`]: 'shared-is-independent',
  [`${SRC}/server/importsClient.ts`]: 'server-without-browser-code',
  [`${SRC}/client/api/importsServer.ts`]: 'browser-without-server-code',
  [`${SRC}/client/api/importsEditor.ts`]: 'core-knows-no-editor',
  [`${SRC}/client/dom/importsUi.ts`]: 'client-leaves-stay-inside',
  [`${SRC}/client/text/importsUi.ts`]: 'client-sessions-without-ui',
  [`${SRC}/editors/bpmn/importsClient.ts`]: 'editor-uses-the-contract',
  [`${SRC}/editors/bpmn/importsOtherEditor.ts`]: 'editor-uses-the-contract',
  [`${SRC}/editors/bpmn/server.ts`]: 'editor-server-uses-the-server-api',
  [`${SRC}/editors/bpmn/importsContractByPath.ts`]: 'editor-imports-the-package-by-name',
  [`${SRC}/client/api/importsTest.ts`]: 'no-tests-in-production-code',
}

interface Violation {
  readonly from: string
  readonly rule: { readonly name: string }
}

function cruiseFixtures(): Record<string, string> {
  const project = new FixtureProject('architecture', ['.dependency-cruiser.cjs', 'tsconfig.json', 'types'])
  const { summary } = project.run('depcruise', ['packages', '--output-type', 'json']) as {
    readonly summary: { readonly violations: readonly Violation[] }
  }
  project.remove()
  return Object.fromEntries(summary.violations.map(({ from, rule }) => [from, rule.name]))
}

describe('architecture rules', () => {
  it('each report exactly their planted import', () => {
    expect(cruiseFixtures()).toEqual(RULE_BY_FIXTURE)
  }, 30_000)

  it('all have a planted import', () => {
    const config = createRequire(import.meta.url)('../.dependency-cruiser.cjs') as {
      readonly forbidden: readonly { readonly name: string }[]
    }
    const proven = Object.values(RULE_BY_FIXTURE)
    expect(config.forbidden.map(({ name }) => name).filter((name) => !proven.includes(name))).toEqual([])
  })
})
