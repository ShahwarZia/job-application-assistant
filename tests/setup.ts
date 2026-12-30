import type { Page } from '@playwright/test'
import type { components } from '../app/types/api'

type Setup = components['schemas']['Setup']

/** Answers `/api/setup` itself, because the demo always has everything. Change the result, and the next answer is different. */
export async function answerSetup(page: Page, parts: Partial<Setup> = {}) {
  const setup: Setup = { demo: false, profile: 'ok', contact: 'ok', me: 'ok', model: 'ok', ...parts }
  await page.route('**/api/setup', route => route.fulfill({ json: setup }))
  return setup
}
