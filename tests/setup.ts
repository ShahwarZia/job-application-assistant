import type { Page } from '@playwright/test'
import type { components } from '../app/types/api'

type Setup = components['schemas']['Setup']

/** The fictional person of the demo. */
export const ERIKA: components['schemas']['Contact'] = { name: 'Erika Mustermann', street: 'Musterweg 12', city: '10115 Berlin', email: 'erika.mustermann@example.com', phone: '030 23125042' }

/** Answers `/api/setup` itself, because the demo always has everything. Change the result, and the next answer is different. */
export async function answerSetup(page: Page, parts: Partial<Setup> = {}) {
  const setup: Setup = { demo: false, profile: 'ok', contact: 'ok', me: 'ok', model: 'ok', ...parts }
  await page.route('**/api/setup', route => route.fulfill({ json: setup }))
  return setup
}
