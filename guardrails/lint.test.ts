import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FixtureProject } from './fixtureProject.ts'

const SRC = 'packages/editor/src/fixture'
const TEST = 'packages/editor/test/fixture'

/** One planted violation per rule `.oxlintrc.json` configures. The `-allowed` fixtures are missing here on purpose. */
const RULE_BY_FIXTURE: Readonly<Record<string, string>> = {
  [`${SRC}/no-console.ts`]: 'eslint(no-console)',
  [`${SRC}/no-underscore-dangle.ts`]: 'eslint(no-underscore-dangle)',
  [`${SRC}/no-unassigned-import.ts`]: 'import(no-unassigned-import)',
  [`${SRC}/no-cycle-first.ts`]: 'import(no-cycle)',
  [`${SRC}/no-cycle-second.ts`]: 'import(no-cycle)',
  [`${SRC}/ban-ts-comment.ts`]: 'typescript(ban-ts-comment)',
  [`${SRC}/consistent-type-imports.ts`]: 'typescript(consistent-type-imports)',
  [`${SRC}/no-explicit-any.ts`]: 'typescript(no-explicit-any)',
  [`${SRC}/no-non-null-assertion.ts`]: 'typescript(no-non-null-assertion)',
  [`${SRC}/no-floating-promises.ts`]: 'typescript(no-floating-promises)',
  [`${SRC}/no-misused-promises.ts`]: 'typescript(no-misused-promises)',
  [`${SRC}/await-thenable.ts`]: 'typescript(await-thenable)',
  [`${SRC}/complexity.ts`]: 'eslint(complexity)',
  [`${SRC}/max-depth.ts`]: 'eslint(max-depth)',
  [`${SRC}/max-params.ts`]: 'eslint(max-params)',
  [`${SRC}/max-lines-per-function.ts`]: 'eslint(max-lines-per-function)',
  [`${SRC}/no-module-state.ts`]: 'encapsulation(no-module-state)',
  [`${SRC}/no-module-state-collection.ts`]: 'encapsulation(no-module-state)',
  [`${SRC}/no-open-field.ts`]: 'encapsulation(no-open-field)',
  [`${SRC}/no-open-field-collection.ts`]: 'encapsulation(no-open-field)',
  [`${SRC}/textUtils.ts`]: 'encapsulation(no-utility-module)',
  [`${SRC}/no-export-all.ts`]: 'encapsulation(no-export-all)',
  [`${TEST}/expect-expect.test.ts`]: 'vitest(expect-expect)',
  [`${TEST}/valid-expect.test.ts`]: 'vitest(valid-expect)',
  [`${TEST}/no-conditional-in-test.test.ts`]: 'vitest(no-conditional-in-test)',
  [`${TEST}/no-conditional-expect.test.ts`]: 'vitest(no-conditional-expect)',
  [`${TEST}/no-standalone-expect.test.ts`]: 'vitest(no-standalone-expect)',
  [`${TEST}/no-identical-title.test.ts`]: 'vitest(no-identical-title)',
  [`${TEST}/no-focused-tests.test.ts`]: 'vitest(no-focused-tests)',
  [`${TEST}/no-disabled-tests.test.ts`]: 'vitest(no-disabled-tests)',
}

interface RuleSet {
  readonly rules: Readonly<Record<string, unknown>>
}

/** The names of the rules the configuration turns on, without their plugin. */
function configuredRules(): string[] {
  const config = JSON.parse(readFileSync(join(import.meta.dirname, '../.oxlintrc.json'), 'utf8')) as RuleSet & {
    readonly overrides: readonly RuleSet[]
  }
  return [config, ...config.overrides]
    .flatMap(({ rules }) => Object.entries(rules))
    .filter(([, setting]) => setting !== 'off')
    .map(([rule]) => rule.replace(/^.*\//, ''))
}

function lintFixtures(): Record<string, string[]> {
  const project = new FixtureProject('lint', ['.oxlintrc.json', 'tooling', 'tsconfig.json', 'types'])
  const { diagnostics } = project.run('oxlint', ['--format', 'json', 'packages', 'scripts']) as {
    readonly diagnostics: readonly { readonly code: string; readonly filename: string }[]
  }
  project.remove()
  const rulesByFile: Record<string, string[]> = {}
  for (const { code, filename } of diagnostics) {
    rulesByFile[filename] = [...new Set([...(rulesByFile[filename] ?? []), code])]
  }
  return rulesByFile
}

describe('lint rules', () => {
  it('each report exactly their planted violation, and nothing in an allowed case', () => {
    expect(lintFixtures()).toEqual(
      Object.fromEntries(Object.entries(RULE_BY_FIXTURE).map(([file, rule]) => [file, [rule]])),
    )
  }, 30_000)

  it('all have a planted violation', () => {
    const proven = Object.values(RULE_BY_FIXTURE).map((code) => code.replace(/^.*\(|\)$/g, ''))
    expect(configuredRules().filter((rule) => !proven.includes(rule))).toEqual([])
  })
})
