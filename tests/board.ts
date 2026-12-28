import type { Page } from '@playwright/test'

/** Finds the parts of the board on Home. */
/** A column. On a phone, only the open step is there. */
export const column = (page: Page, name: string) => page.getByRole('region', { name })
/** Opens a step: the head of a column, or a part of the strip on a phone. */
export const head = (page: Page, name: string) =>
  page.getByRole('button', { name: name === 'Being written' ? /Being written|Writing/ : name }).and(page.locator('[aria-expanded]'))
/** The titles of the cards in the wide column, from the front to the back. */
export const cards = (page: Page) => page.locator('li:has(> article) h3, li > div > button > span[lang=de]')
