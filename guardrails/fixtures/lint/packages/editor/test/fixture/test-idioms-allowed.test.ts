import { beforeEach, expect, it } from 'vitest'

let values: string[]

beforeEach(() => {
  values = ['first']
})

it('may keep state per test and assert a value exists', () => {
  expect(values[0]!.length).toBe(5)
})
