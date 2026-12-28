import { defineConfig } from 'vitest/config'

// Only for functions without Vue and without the API. The browser tests are Playwright's.
export default defineConfig({ test: { include: ['tests/unit/**/*.test.ts'] } })
