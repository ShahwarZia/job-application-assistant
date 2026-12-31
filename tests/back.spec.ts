import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { answerJobs, answerLetters, job, letter } from './answers'
import { column, head } from './board'
import { answerSetup } from './setup'

const back = (page: Page, name: string) => page.locator('main').getByRole('link', { name, exact: true }).first()
/** Waits for the page. Otherwise the next click or the Back button could come before it. */
async function openLetters(page: Page) {
  await page.getByRole('link', { name: 'Letters' }).click()
  await expect(page).toHaveURL('/letters')
}

test.beforeEach(async ({ page }) => {
  await answerSetup(page)
  await answerJobs(page, [job('1'), job('9')])
  await answerLetters(page, [letter('1', { kind: 'review' }), letter('2', { kind: 'review' }), letter('3', { kind: 'exported' })])
})

test('from Letters, the way back leads to Letters, also after the next letter', async ({ page }) => {
  await page.goto('/letters')
  await page.getByRole('link', { name: 'Review: Job 1' }).click()
  await expect(back(page, 'Letters')).toBeVisible()
  await page.getByRole('link', { name: '1 more needs you' }).click()
  await expect(page).toHaveURL('/letters/2')
  await back(page, 'Letters').click()
  await expect(page).toHaveURL('/letters')
})

test('from Jobs, the way back opens the same ad again', async ({ page }) => {
  await page.goto('/jobs?job=1')
  await page.getByRole('link', { name: 'Review letter' }).click()
  await expect(page).toHaveURL('/letters/1')
  await back(page, 'Jobs').click()
  await expect(page).toHaveURL('/jobs?job=1')
})

test('from Jobs, the way back opens an ad again that was open without my choice', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone opens no ad by itself')
  const server = await answerLetters(page, [])
  await page.goto('/')
  await page.getByRole('link', { name: 'Jobs' }).click()
  const ad = page.getByRole('region', { name: 'Job ad' })
  await ad.getByRole('button', { name: 'Write letter' }).click()
  await expect.poll(() => server.letters.length).toBe(1)
  await expect(ad.getByRole('heading', { name: 'Job 1' })).toBeVisible()
  server.letters = [letter('1', { kind: 'review' })]
  await ad.getByRole('link', { name: 'Review letter' }).click()
  await back(page, 'Jobs').click()
  await expect(page).toHaveURL('/jobs')
  await expect(ad.getByRole('heading', { name: 'Job 1' })).toBeVisible()
  await openLetters(page)
  await page.getByRole('link', { name: 'Jobs' }).click()
  await expect(ad.getByRole('heading', { name: 'Job 9' })).toBeVisible() // the usual one
})

test('a deleted letter leads back too', async ({ page }) => {
  await page.goto('/letters')
  await page.getByRole('link', { name: 'Review: Job 1' }).click()
  await page.getByRole('button', { name: 'Delete this letter' }).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page).toHaveURL('/letters')
})

test('a letter from a narrow column leaves the wide one open', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone has no narrow column')
  await page.goto('/')
  await head(page, 'Found').click()
  await column(page, 'Needs you').getByRole('link', { name: 'Review letter' }).click()
  await back(page, 'Home').click()
  await expect(head(page, 'Found')).toHaveAttribute('aria-expanded', 'true')
  await column(page, 'Needs you').getByRole('link', { name: 'Review letter' }).click()
  await expect(page).toHaveURL('/letters/1')
  await page.goBack()
  await expect(head(page, 'Found')).toHaveAttribute('aria-expanded', 'true')
  await openLetters(page)
  await page.getByRole('link', { name: 'Home' }).click()
  await expect(head(page, 'Needs you')).toHaveAttribute('aria-expanded', 'true') // the usual first one
})

test('Home opens its usual column if I come from Letters, also after a letter', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone has no narrow column')
  await page.goto('/')
  await head(page, 'Found').click()
  await column(page, 'Needs you').getByRole('link', { name: 'Review letter' }).click()
  await back(page, 'Home').click()
  await expect(head(page, 'Found')).toHaveAttribute('aria-expanded', 'true')
  await openLetters(page)
  await page.goBack() // to a Home that has a letter before it in the history
  await expect(head(page, 'Needs you')).toHaveAttribute('aria-expanded', 'true')
  await head(page, 'Found').click()
  await openLetters(page)
  await page.getByRole('link', { name: 'Review: Job 1' }).click()
  await expect(back(page, 'Letters')).toBeVisible()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' }).click()
  await expect(head(page, 'Needs you')).toHaveAttribute('aria-expanded', 'true') // the letter wasn't opened on Home
})
