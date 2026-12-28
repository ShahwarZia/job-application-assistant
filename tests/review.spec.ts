import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { Letter } from '../app/types'
import { answerJobs, answerLetters, job, letter, writing } from './answers'
import { answerSetup } from './setup'

const FACTS: Letter['facts'] = {
  F1: { text: 'Von 2021 bis 2026 habe ich bei Muster Praxissoftware gearbeitet.', place: { kind: 'work', employer: 'Muster Praxissoftware GmbH' } },
  F2: { text: 'Ich habe einen Bachelor in Medieninformatik.', place: { kind: 'education', employer: '' } },
  T1: { text: 'Mein Gehaltswunsch ist 60.000 Euro.', place: { kind: 'typed', employer: '' } },
}
const PARAGRAPHS: Letter['paragraphs'] = [
  { text: 'Sehr geehrte Damen und Herren,', facts: [], problems: [] },
  { text: 'bei der Muster Praxissoftware GmbH habe ich mit Vue 3 gearbeitet.', facts: ['F1'], problems: [] },
  { text: 'Ich habe einen Bachelor in Medieninformatik.', facts: ['F2'], problems: [] },
]
const review = (parts: Partial<Letter> = {}) => letter('1', { kind: 'review' }, { facts: FACTS, paragraphs: PARAGRAPHS, ...parts })

const text = (page: Page) => page.getByRole('region', { name: 'Text of the letter' })
const place = (page: Page, name: string) => text(page).getByRole('button', { name })
const picture = (page: Page) => page.getByRole('button', { name: 'Page 1, make it bigger' })

test('a paragraph shows the places of its facts, and the facts while you look at it', async ({ page, isMobile }) => {
  await answerLetters(page, [review()])
  await page.goto('/letters/1')
  await expect(place(page, 'Muster Praxissoftware GmbH')).toBeVisible()
  await expect(text(page).getByText(FACTS.F1!.text)).toHaveCount(0)

  // With the keyboard, on both sizes.
  await place(page, 'Muster Praxissoftware GmbH').focus()
  await expect(text(page).getByText(FACTS.F1!.text)).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(text(page).getByText(FACTS.F2!.text).last()).toBeVisible()
  await expect(text(page).getByText(FACTS.F1!.text)).toHaveCount(0)

  if (isMobile) return
  const below = (await text(page).getByText('Ich habe einen Bachelor').first().boundingBox())!
  await text(page).getByText('bei der Muster Praxissoftware GmbH').hover()
  await expect(text(page).getByText(FACTS.F1!.text)).toBeVisible()
  // The facts lie over the notes below, so the letter doesn't move under the mouse.
  expect(await text(page).getByText('Ich habe einen Bachelor').first().boundingBox()).toEqual(below)
})

test('with a problem, the words have a wave, and the reason and all facts are there', async ({ page }) => {
  await answerLetters(page, [review({
    paragraphs: [
      { text: 'Von 2014 bis 2026 habe ich dort gearbeitet.', facts: ['F1'], problems: [{ words: '2014', reason: '"2014" is in none of your facts', typed: false }] },
      { text: 'Mein Gehaltswunsch ist 60.000 Euro.', facts: ['T1'], problems: [{ words: '60.000', reason: '"60.000" is in none of your facts', typed: true }] },
    ],
    problems: ['the letter needs 2 pages'],
  })])
  await page.goto('/letters/1')
  await expect(page.getByText('Muster GmbH, 3 problems found')).toBeVisible()
  await expect(text(page).locator('.pencil-wave')).toHaveText(['2014', '60.000'])
  await expect(text(page).getByText('"2014" is in none of your facts', { exact: true })).toBeVisible()
  await expect(text(page).getByText(FACTS.F1!.text)).toBeVisible()
  await expect(text(page).getByText('"60.000" is in none of your facts. Please check it', { exact: true })).toBeVisible()
  await expect(text(page).getByText('Typed by you', { exact: true })).toBeVisible()
  await expect(page.getByText('the letter needs 2 pages')).toBeVisible()
})

test('at the top stands what to check about the address and what is missing', async ({ page }) => {
  const server = await answerLetters(page, [review({ gaps: ['Docker', 'Kubernetes'] })])
  await page.goto('/letters/1')
  await expect(page.getByText('Is the company there too?')).toBeVisible()
  await expect(page.getByText('Not in the letter: Docker, Kubernetes')).toBeVisible()
  server.letters = [review({ has_address_from_ad: false })]
  await page.reload()
  await expect(text(page)).toContainText('Bewerbung als Job 1')
  await expect(page.getByText('Is the company there too?')).toHaveCount(0)
  await expect(page.getByText('Not in the letter')).toHaveCount(0)
})

test('many notes at the top never lie on the notes of a paragraph', async ({ page }) => {
  await answerLetters(page, [review({ gaps: Array.from({ length: 14 }, (_, index) => `Technology ${index + 1}`) })])
  await page.goto('/letters/1')
  const notes = (await page.getByText('The ad asks for it, but').boundingBox())!
  expect((await place(page, 'Muster Praxissoftware GmbH').boundingBox())!.y).toBeGreaterThanOrEqual(notes.y + notes.height)
})

test('a mark is at the height of its first line, in each width', async ({ page }) => {
  await answerLetters(page, [review()])
  await page.goto('/letters/1')
  for (const width of [320, 390, 800, 1136, 1280, 1900]) {
    await page.setViewportSize({ width, height: 832 })
    await expect.poll(async () => {
      const name = (await place(page, 'Muster Praxissoftware GmbH').boundingBox())!
      const mark = (await text(page).locator('svg').nth(1).boundingBox())! // the first one is the question mark
      const isBeside = mark.x + mark.width <= name.x
      return isBeside && mark.y + mark.height / 2 > name.y - 2 && mark.y + mark.height / 2 < name.y + 22
    }, `mark at ${width} px`).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `nothing is wider than ${width} px`).toBe(width)
  }
})

test('the finished page gets bigger with a click, and the ad is only loaded when you open it', async ({ page }) => {
  await answerLetters(page, [review()])
  await answerJobs(page, [job('1')])
  const ads: string[] = []
  page.on('request', (one) => { if (one.url().endsWith('/api/jobs/1')) ads.push(one.url()) })
  await page.goto('/letters/1')
  await picture(page).click()
  await expect(page.getByRole('dialog', { name: 'Page 1' }).getByRole('img', { name: 'Page 1 of the finished letter' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Your signature comes in when you approve it.')).toBeVisible()
  expect(ads).toEqual([])
  await page.getByRole('button', { name: 'Job ad' }).click()
  await expect(page.getByText('Wir arbeiten mit')).toBeVisible()
  await expect(picture(page)).toBeHidden()
  expect(ads).toHaveLength(1)
})

test('the old picture stays until the new one is there, and it is freed then', async ({ page }) => {
  await page.addInitScript(() => {
    const freed: string[] = []
    Object.assign(window, { freed })
    const free = URL.revokeObjectURL.bind(URL)
    URL.revokeObjectURL = (url) => { if (url) freed.push(url); free(url) }
  })
  const server = await answerLetters(page, [review()])
  let goOn = () => {}
  let asked = 0
  await page.route('**/api/letters/1/pages/1', async (route) => {
    if (++asked > 1) await new Promise<void>((resolve) => { goOn = resolve })
    await route.fallback()
  })
  await page.goto('/letters/1')
  const image = picture(page).locator('img')
  const before = (await image.getAttribute('src'))!

  // Approved in another window: the text is the same, but now the picture has the signature.
  server.letters = [letter('1', { kind: 'exported' }, { ...review(), state: { kind: 'exported' }, changed_at: '2026-12-02T10:00:00Z' })]
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect.poll(() => asked).toBe(2)
  await expect(image).toHaveAttribute('src', before)
  goOn()
  await expect(image).not.toHaveAttribute('src', before)
  expect(await page.evaluate(() => (window as unknown as { freed: string[] }).freed)).toEqual([before])
  await expect(page.getByText('Your signature comes in when you approve it.')).toHaveCount(0)
})

test('if a page can\'t be drawn, it says why, and "Try again" asks again', async ({ page }) => {
  await answerLetters(page, [review()])
  let isBroken = true
  await page.route('**/api/letters/1/pages/1', route => isBroken ? route.fulfill({ status: 409, json: { detail: 'the PDF can\'t be made, the terminal says why' } }) : route.fallback())
  await page.goto('/letters/1')
  await expect(page.getByText('The PDF can\'t be made, the terminal says why.')).toBeVisible()
  isBroken = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(picture(page)).toBeVisible()
})

test('a letter that is written shows its step here too, and then the text comes by itself', async ({ page }) => {
  await page.clock.install()
  const server = await answerLetters(page, [letter('2', writing()), letter('1', { kind: 'queued', before: 1 }, { paragraphs: [], pages: 0 })])
  await page.goto('/letters/1')
  await expect(page.getByText('Waits for 1 letter before it.')).toBeVisible()
  await expect(page.getByText('The page comes when the letter is ready.')).toBeVisible()
  const until = (words: string) => expect.poll(async () => {
    await page.clock.fastForward(2000)
    return page.locator('main').textContent()
  }).toContain(words)
  server.letters = [letter('2', { kind: 'review' }), letter('1', writing(), { paragraphs: [], pages: 0 })]
  await until('The model is writing it.')
  server.letters = [letter('2', { kind: 'review' }), review()]
  await until('Ich habe einen Bachelor in Medieninformatik.')
  await expect(page.getByText('The model is writing it.')).toHaveCount(0)
  await expect(page.getByRole('link', { name: '1 more needs you' })).toBeVisible()
})

test('a failed letter says why', async ({ page }) => {
  await answerLetters(page, [letter('1', { kind: 'failed', failed_step: 'draft', reason: 'HTTP 503' }, { paragraphs: [], pages: 0 })])
  await page.goto('/letters/1')
  await expect(page.getByText('No model gave an answer', { exact: true })).toBeVisible()
})

test('an unknown letter is gone, but without an answer the page only says so', async ({ page }) => {
  await answerSetup(page, { demo: true })
  const server = await answerLetters(page, [])
  await page.goto('/letters/1')
  await expect(page.getByRole('heading', { name: 'This letter is gone' })).toBeVisible()

  server.letters = [review()]
  server.isDown = true
  await page.reload()
  await expect(page.getByText('The letter could not be loaded.')).toBeVisible()
  await expect(page.getByText('This letter is gone')).toHaveCount(0)
  server.isDown = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(text(page)).toContainText('Sehr geehrte Damen und Herren,')
})

test('"more need you" opens the next letter', async ({ page }) => {
  await answerLetters(page, [review(), letter('2', { kind: 'review' }), letter('3', { kind: 'exported' })])
  await page.goto('/letters/1')
  await page.getByRole('link', { name: '1 more needs you' }).click()
  await expect(page).toHaveURL('/letters/2')
  await expect(page.getByRole('heading', { level: 1, name: 'Job 2' })).toBeVisible()
  await page.locator('main').getByRole('link', { name: 'Home' }).click()
  await expect(page).toHaveURL('/')
})
