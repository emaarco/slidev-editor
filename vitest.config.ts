import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['packages/*/test/**/*.test.ts', 'guardrails/*.test.ts'],
    environment: 'node',
  },
})
