import { defineConfig, devices } from '@playwright/test'

const URL = 'http://127.0.0.1:3001' // the demo, never your own app on port 3000

export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts', // the unit tests are Vitest's
  forbidOnly: !!process.env.CI,
  // More browsers at once can fill the memory of WSL. Then everything gets so slow that
  // tests fail without a mistake in the app.
  workers: 2,
  use: { baseURL: URL, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 832 } } },
    // demo.spec.ts changes the demo, so it runs only once. It tests the phone itself.
    { name: 'phone', testIgnore: 'demo.spec.ts', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: 'pnpm demo',
    url: `${URL}/api/setup`, // answers only when the page and the API are both ready
    timeout: 240_000, // the first start loads the API and all that it needs
    reuseExistingServer: !process.env.CI,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 }, // so the API deletes its temporary folder
  },
})
