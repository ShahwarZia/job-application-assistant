import { expect, test } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'
import type { Letter } from '../app/types'
import { cards, column, head } from './board'

// These tests change the demo. So they run one after the other, and each one starts anew.
test.beforeEach(async ({ request }) => {
  const setup = await (await request.get('/api/setup')).json()
  expect(setup.demo, 'only the demo may lose its letters').toBe(true)
  for (const { run_id } of await (await request.get('/api/letters')).json()) await request.delete(`/api/letters/${run_id}`)
  for (const { ref } of (await (await request.get('/api/jobs')).json()).jobs) await request.post('/api/jobs/hidden', { data: { ref, hidden: false } })
})

/** Writes a letter without the page, for a test that begins with a finished one. */
async function writeLetter(request: APIRequestContext, ref = '10000-0000000001-S'): Promise<Letter> {
  const { run_id } = await (await request.post('/api/letters', { data: { ref } })).json()
  const read = async (): Promise<Letter> => (await request.get(`/api/letters/${run_id}`)).json()
  await expect.poll(async () => (await read()).state.kind, { timeout: 40_000 }).toBe('review')
  return read()
}

test('Home shows the found jobs, with my skills in the ad', async ({ page }) => {
  await page.goto('/')
  await expect(head(page, 'Found')).toHaveAttribute('aria-expanded', 'true')
  const card = page.getByRole('article', { name: 'Frontend Entwickler Vue und TypeScript' })
  await expect(card).toContainText('Beispiel Kliniksoftware GmbH, 4 of your skills')
  await expect(card.getByRole('list', { name: 'Your skills in this ad' }).getByRole('listitem')).toHaveText(['Vue 3', 'TypeScript', 'Node.js', 'Playwright'])
  await expect(card.getByRole('heading', { name: 'Ihre Aufgaben' })).toBeVisible()
  await expect(card.locator('.pencil-line').first()).toHaveText('Vue 3')
  // The one that asks for better English is the last one, so it is on top.
  await expect(cards(page).last()).toHaveText('Senior Frontend Entwickler')
})

test('a job that is not for me stays off the board, also after a new search', async ({ page, request }) => {
  await page.goto('/')
  await page.getByRole('article', { name: 'Frontend Entwickler Vue und TypeScript' }).getByRole('button', { name: 'Not for me' }).click()
  await expect(head(page, 'Found')).toHaveText(/5/)
  expect((await request.post('/api/jobs/search', { data: {} })).status()).toBe(200)
  await page.reload()
  await expect(head(page, 'Found')).toHaveText(/5/)
  await expect(cards(page).first()).toHaveText('Webentwickler für barrierefreie Formulare')
})

test('two letters are written one after the other, and one is approved', async ({ page, request, baseURL }) => {
  test.setTimeout(90_000)
  const others: string[] = []
  page.on('request', (one) => { if (!one.url().startsWith(baseURL!) && !/^(data|blob):/.test(one.url())) others.push(one.url()) })
  await page.goto('/')
  for (const title of ['Frontend Entwickler Vue und TypeScript', 'Webentwickler für barrierefreie Formulare']) {
    await page.getByRole('article', { name: title }).getByRole('button', { name: 'Write letter' }).click()
  }
  await expect(head(page, 'Being written')).toHaveText(/2/)
  await expect(column(page, 'Being written')).toContainText('1 more after it')
  await expect(page.getByRole('article', { name: 'Softwareentwickler Webshop' })).toBeVisible() // the next job

  // The demo needs five seconds for each text, and some letters are corrected once.
  await expect(page.getByRole('link', { name: 'Letters 2 need you' })).toBeVisible({ timeout: 60_000 })
  await expect(head(page, 'Found')).toHaveAttribute('aria-expanded', 'true')
  await page.reload()
  await expect(head(page, 'Needs you')).toHaveAttribute('aria-expanded', 'true')
  await expect(cards(page)).toHaveCount(2)
  await expect(page.getByRole('article')).toContainText('Mit freundlichen Grüßen')

  const [{ run_id }] = await (await request.get('/api/letters')).json()
  const { etag } = await (await request.get(`/api/letters/${run_id}`)).json()
  expect((await request.post(`/api/letters/${run_id}/decision`, { data: { action: 'approve', etag } })).status()).toBe(200)
  await page.reload()
  const approved = column(page, 'Approved')
  await expect.poll(() => approved.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  const pdf = await approved.getByRole('link', { name: 'Open PDF' }).getAttribute('href')
  expect((await request.get(pdf!)).headers()['content-type']).toBe('application/pdf')
  expect(others, 'the page asks no other server than ours').toEqual([])
})

test('the review shows the facts behind a letter, and what no fact shows', async ({ page, request }) => {
  test.setTimeout(60_000)
  const { run_id, etag, paragraphs } = await writeLetter(request)
  await page.goto('/')
  await page.getByRole('link', { name: 'Review letter' }).click()
  const text = page.getByRole('region', { name: 'Text of the letter' })
  await text.getByText('Dort habe ich den Kalender gebaut').hover()
  await expect(text.getByText('Ich habe den Kalender gebaut, in dem die Praxen')).toBeVisible()
  await expect.poll(() => page.getByRole('button', { name: 'Page 1, make it bigger' }).locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)

  // As if another window had changed it: a wrong year, and a sentence that no fact shows.
  const changed = paragraphs.map(one => one.text.replace('2021', '2014').replace('gut Englisch.', 'gut Englisch. Mein Gehaltswunsch ist 60.000 Euro.')).join('\n\n')
  expect((await request.post(`/api/letters/${run_id}/decision`, { data: { action: 'edit', text: changed, etag } })).status()).toBe(200)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(text.locator('.pencil-wave')).toHaveText(['2014', '60.000'])
  await expect(text.getByText('"2014" is in none of your facts. Please check it', { exact: true })).toBeVisible()
  await expect(text.getByText('Von 2021 bis 2026 habe ich als Softwareentwicklerin')).toBeVisible() // to compare the two
  await expect(text.getByText('Typed by you', { exact: true })).toHaveCount(2)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('a letter gets from "Found" to "Needs you"', async ({ page }) => {
    test.setTimeout(60_000)
    await page.goto('/')
    await expect(head(page, 'Found')).toHaveText(/6/)
    await page.getByRole('article').getByRole('button', { name: 'Write letter' }).tap()
    await expect(head(page, 'Being written')).toHaveText(/1/)
    await expect(head(page, 'Found')).toHaveText(/5/)
    await expect(head(page, 'Needs you')).toHaveText(/1/, { timeout: 40_000 })
    await head(page, 'Needs you').tap()
    await expect(page.getByRole('link', { name: 'Review letter' })).toBeVisible()
  })
})
