import { expect, it } from 'vitest'

it('checks only a failure', async () => {
  await Promise.reject(new Error('no')).catch((error: unknown) => expect(error).toBeInstanceOf(Error))
})
