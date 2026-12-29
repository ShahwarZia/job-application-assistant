import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { answerJobs, answerLetters, letter, writing } from './answers'
import { answerSetup } from './setup'

const band = (page: Page, name: string) => page.locator('main').getByRole('region', { name })
const titles = (page: Page) => page.locator('main').getByRole('listitem').getByRole('link', { name: /^Job \d+$/ })
const search = (page: Page) => page.getByRole('searchbox', { name: 'Find a company or a job' })
const approved = (count: number) => Array.from({ length: count }, (_, index) => letter(`${index + 1}`, { kind: 'exported' }))

test.beforeEach(async ({ page }) => {
  await answerSetup(page)
  await answerJobs(page, [])
})

test('the letters stand in the three steps of Home, each with its next step', async ({ page }) => {
  await answerLetters(page, [
    letter('1', { kind: 'exported' }),
    letter('2', { kind: 'failed', failed_step: 'draft', reason: 'HTTP 503' }),
    letter('3', { kind: 'queued', before: 1 }),
    letter('4', writing()),
    letter('5', { kind: 'review' }),
  ])
  await page.goto('/letters')
  await expect(titles(page)).toHaveText(['Job 4', 'Job 3', 'Job 5', 'Job 2', 'Job 1'])
  await expect(band(page, 'Being written')).toContainText('The model is writing it')
  await expect(band(page, 'Being written')).toContainText('Waits for 1 letter before it')
  await expect(band(page, 'Needs you').getByRole('heading')).toContainText('2')
  await expect(band(page, 'Needs you')).toContainText('No model gave an answer')
  await expect(band(page, 'Approved')).toContainText('1 December')
  await expect(page.getByRole('link', { name: 'Open PDF: Job 1' })).toHaveAttribute('href', '/api/letters/1/file')
  await expect(search(page)).toHaveCount(0) // five are easy to look through

  await page.getByRole('button', { name: 'Try again: Job 2' }).click()
  await expect(band(page, 'Being written').getByRole('listitem')).toHaveCount(3)
  await page.getByRole('link', { name: 'Review: Job 5' }).click()
  await expect(page).toHaveURL('/letters/5')
  await page.goBack()
  await titles(page).last().click()
  await expect(page).toHaveURL('/letters/1')
})

test('from eight letters on, a search finds one', async ({ page }) => {
  await answerLetters(page, [letter('8', { kind: 'review' }), ...approved(7)])
  await page.goto('/letters')
  await expect(titles(page)).toHaveCount(8)
  await search(page).fill('gmbh 7')
  await expect(titles(page)).toHaveText(['Job 7'])
  await expect(band(page, 'Needs you')).toHaveCount(0)
  await search(page).fill('Lager')
  await expect(page.getByText('No letter fits "Lager".')).toBeVisible()
  await search(page).fill('')
  await expect(titles(page)).toHaveCount(8)
})

test('the search stays while it hides letters, also with less than eight', async ({ page }) => {
  const server = await answerLetters(page, approved(8))
  await page.goto('/letters')
  await search(page).fill('Job 3')
  await expect(titles(page)).toHaveCount(1)
  server.letters = approved(5) // deleted in another window
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await search(page).fill('Job')
  await expect(titles(page)).toHaveCount(5)
  await search(page).fill('')
  await expect(search(page)).toHaveCount(0)
})

test('without letters, the page leads to the jobs', async ({ page }) => {
  await answerLetters(page, [])
  await page.goto('/letters')
  await expect(page.getByText('There is no letter yet.')).toBeVisible()
  await page.getByRole('link', { name: 'See the jobs' }).click()
  await expect(page).toHaveURL('/')
})

test('long names fit in each width, and the bar covers no letter', async ({ page, isMobile }) => {
  const long = { ref: 'x', title: '', short_title: 'Wissenschaftliche Mitarbeiterin Dokumentenverarbeitungssystementwicklung', employer: 'Landesbetriebfürdigitaleverwaltungschleswigholstein und Partner', link: '' }
  await answerLetters(page, [letter('1', writing(), { job: long }), letter('2', { kind: 'failed', failed_step: 'fix', reason: null }, { job: long }), ...approved(9).map(one => ({ ...one, run_id: `a${one.run_id}`, job: long }))])
  await page.goto('/letters')
  await expect(page.locator('main').getByRole('listitem')).toHaveCount(11)
  for (const width of [320, 390, 800, 1136, 1280, 1900]) {
    await page.setViewportSize({ width, height: 832 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `nothing is wider than ${width} px`).toBe(width)
  }
  if (!isMobile) return
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const last = (await page.locator('main').getByRole('listitem').last().boundingBox())!
  expect(last.y + last.height).toBeLessThanOrEqual((await page.getByRole('navigation', { name: 'Main' }).boundingBox())!.y)
})
