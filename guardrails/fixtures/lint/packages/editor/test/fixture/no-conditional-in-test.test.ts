import { expect, it } from 'vitest'

it('branches', () => {
  const value = process.platform === 'darwin' ? 1 : 2
  expect(value).toBeGreaterThan(0)
})
