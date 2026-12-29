import type { Page } from '@playwright/test'
import type { components } from '../app/types/api'

type Setup = components['schemas']['Setup']

/** Answers `/api/setup` itself, because the demo always has everything. */
export async function answerSetup(page: Page, parts: Partial<Setup> = {}) {
  const setup: Setup = { demo: false, profile: 'ok', me: 'ok', model: 'ok', ...parts }
  await page.route('**/api/setup', route => route.fulfill({ json: setup }))
}
