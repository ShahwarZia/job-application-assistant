import type { Page } from '@playwright/test'

/** Finds the parts of the board on Home. */
export const column = (page: Page, name: string) => page.getByRole('region', { name })
export const head = (page: Page, name: string) => column(page, name).getByRole('heading', { level: 2 }).getByRole('button')
/** The titles of the cards in the wide column, from the front to the back. */
export const cards = (page: Page) => page.locator('li:has(> article) h3, li > div > button > span[lang=de]')
