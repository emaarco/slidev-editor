import { defineConfig, devices } from '@playwright/test'

const PORT = 3090

/**
 * End-to-end tests against the demo deck in `slidev dev`. The tests edit the deck's real files and restore them
 * afterwards (see e2e/deckFiles.ts), so they run one at a time.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1400, height: 900 },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1400, height: 900 } } }],
  webServer: {
    command: `npx slidev slides.md --port ${PORT} --bind 127.0.0.1`,
    cwd: 'examples/demo',
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
