import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { Letter } from '../app/types'
import { answerJobs, answerLetters, edited, job, letter, writing } from './answers'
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
const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true })
const undo = (page: Page) => page.getByRole('button', { name: 'Undo my last change' })
const place = (page: Page, name: string) => text(page).getByRole('button', { name })
const picture = (page: Page) => page.getByRole('button', { name: 'Page 1, make it bigger' })

test('a paragraph shows the places of its facts, and the facts while you look at it', async ({ page, isMobile }) => {
  await answerLetters(page, [review()])
  await page.goto('/letters/1')
  await expect(place(page, 'Muster Praxissoftware GmbH')).toBeVisible()
  await expect(text(page).getByText(FACTS.F1!.text)).toHaveCount(0)

  // With the keyboard, on both sizes: from a paragraph to its places, and to the next one.
  await field(page, 'Paragraph 2').focus()
  await expect(text(page).getByText(FACTS.F1!.text)).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(place(page, 'Muster Praxissoftware GmbH')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(field(page, 'Paragraph 3')).toBeFocused()
  await expect(text(page).getByText(FACTS.F2!.text).last()).toBeVisible()
  await expect(text(page).getByText(FACTS.F1!.text)).toHaveCount(0)

  if (isMobile) return
  const below = (await text(page).getByText('Ich habe einen Bachelor').first().boundingBox())!
  await field(page, 'Paragraph 2').hover()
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

test('a change is saved 1.5 seconds after the last key, and the check marks it', async ({ page }) => {
  await page.clock.install()
  const server = await answerLetters(page, [review()])
  await page.goto('/letters/1')
  await field(page, 'Paragraph 3').fill('Seit 2014 habe ich einen Bachelor.')
  await page.clock.runFor(1400)
  expect(server.decisions).toEqual([])
  await page.clock.runFor(200)
  await expect(text(page).locator('.pencil-wave')).toHaveText('2014')
  await expect(text(page).getByText('"2014" is in none of your facts. Please check it')).toBeVisible()
  await expect(page.getByText('Muster GmbH, 1 problem found')).toBeVisible()
  await expect(field(page, 'Paragraph 3')).toBeFocused()
  // Only what is different.
  expect(server.decisions).toEqual([{ action: 'edit', etag: 'x', text: 'Sehr geehrte Damen und Herren,\n\nbei der Muster Praxissoftware GmbH habe ich mit Vue 3 gearbeitet.\n\nSeit 2014 habe ich einen Bachelor.' }])
})

test('an empty line makes two paragraphs, and an empty field deletes its paragraph', async ({ page }) => {
  await answerLetters(page, [review()])
  await page.goto('/letters/1')
  await field(page, 'Paragraph 3').fill('Eins.\n\nZwei.')
  await field(page, 'Subject').focus() // you are still in the letter, so nothing moves yet
  await field(page, 'Subject').blur()
  await expect(field(page, 'Paragraph 3')).toHaveValue('Eins.')
  await expect(field(page, 'Paragraph 4')).toHaveValue('Zwei.')
  await field(page, 'Paragraph 3').fill('')
  await field(page, 'Paragraph 3').blur()
  await expect(field(page, 'Paragraph 3')).toHaveValue('Zwei.')
  await expect(field(page, 'Paragraph 4')).toHaveCount(0)
})

test('the address and the subject can change, but the subject never gets empty', async ({ page }) => {
  const server = await answerLetters(page, [review()])
  await page.goto('/letters/1')
  await field(page, 'Company and address').fill('Muster AG\n20095 Hamburg')
  await field(page, 'Company and address').blur()
  await expect.poll(() => server.decisions).toEqual([{ action: 'edit', text: '', etag: 'x', recipient: ['Muster AG', '20095 Hamburg'] }])
  await field(page, 'Subject').fill('')
  await field(page, 'Subject').blur()
  await expect(field(page, 'Subject')).toHaveValue('Bewerbung als Job 1')
  expect(server.decisions).toHaveLength(1)
})

test('what you type during a save stays, and it is saved after it', async ({ page }) => {
  const server = await answerLetters(page, [review()])
  const goOn: (() => void)[] = []
  await page.route('**/api/letters/1/decision', async (route) => {
    await new Promise<void>(resolve => goOn.push(resolve))
    await route.fallback()
  })
  await page.goto('/letters/1')
  await field(page, 'Paragraph 3').fill('Eins')
  await field(page, 'Paragraph 2').focus() // leaves the field, and that saves it
  await expect(page.getByText('Checking ...')).toBeAttached()
  await expect.poll(() => goOn.length).toBe(1)
  await field(page, 'Paragraph 2').fill('Zwei')
  await field(page, 'Paragraph 3').focus()
  await field(page, 'Paragraph 3').pressSequentially(' und drei')
  expect(goOn).toHaveLength(1) // never two at the same time
  goOn[0]!()
  await expect.poll(() => goOn.length).toBe(2)
  await expect(field(page, 'Paragraph 3')).toHaveValue('Eins und drei')
  await field(page, 'Paragraph 3').blur()
  goOn[1]!()
  await expect(page.getByText('Checking ...')).toHaveCount(0)
  await expect(field(page, 'Paragraph 2')).toHaveValue('Zwei')
  await expect(field(page, 'Paragraph 3')).toHaveValue('Eins und drei')
  expect(server.letters[0]!.paragraphs.map(one => one.text)).toEqual(['Sehr geehrte Damen und Herren,', 'Zwei', 'Eins und drei'])
  expect(server.decisions.map(one => one.etag)).toEqual(['x', 'v2'])
})

test('"Undo" goes back one step at a time, also after a look at Home', async ({ page }) => {
  await answerLetters(page, [review()])
  await page.goto('/letters/1')
  await expect(field(page, 'Paragraph 3')).toHaveValue('Ich habe einen Bachelor in Medieninformatik.')
  await expect(undo(page)).toHaveCount(0)
  for (const words of ['Eins', 'Zwei']) {
    await field(page, 'Paragraph 3').fill(words)
    await field(page, 'Paragraph 3').blur()
    await expect(undo(page)).toBeVisible()
  }
  // This one isn't saved yet. The click on "Undo" leaves the field, and the button doesn't move.
  await field(page, 'Paragraph 3').fill('Drei')
  await undo(page).click()
  await expect(field(page, 'Paragraph 3')).toHaveValue('Zwei')
  await page.locator('main').getByRole('link', { name: 'Home' }).click()
  await page.getByRole('link', { name: 'Review letter' }).click()
  await undo(page).click()
  await expect(field(page, 'Paragraph 3')).toHaveValue('Eins')
  await undo(page).click()
  await expect(field(page, 'Paragraph 3')).toHaveValue('Ich habe einen Bachelor in Medieninformatik.')
  await expect(undo(page)).toHaveCount(0)
})

test('"Undo" never deletes what another window has done', async ({ page }) => {
  const server = await answerLetters(page, [review()])
  await page.goto('/letters/1')
  await field(page, 'Paragraph 3').fill('Eins')
  await field(page, 'Paragraph 3').blur()
  await expect(undo(page)).toBeVisible()
  server.letters = [edited(server.letters[0]!, { text: 'Aus dem anderen Fenster' })]
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(field(page, 'Paragraph 1')).toHaveValue('Aus dem anderen Fenster')
  await expect(undo(page)).toHaveCount(0)
})

test('if you leave the page and the save fails, your text is in a message', async ({ page }) => {
  const server = await answerLetters(page, [review()])
  await page.goto('/letters/1')
  await field(page, 'Paragraph 3').fill('Mein neuer Satz')
  server.isDown = true
  await page.locator('main').getByRole('link', { name: 'Home' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByText('Mein neuer Satz', { exact: true })).toBeVisible()
})

test('the browser asks before it closes a tab with a change that isn\'t saved', async ({ page }) => {
  await answerLetters(page, [review()])
  await page.goto('/letters/1')
  /** Whether the page would hold the browser back. */
  const asks = () => page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })))
  await expect(field(page, 'Paragraph 3')).toBeVisible()
  expect(await asks()).toBe(false)
  await field(page, 'Paragraph 3').fill('Eins')
  expect(await asks()).toBe(true)
  await field(page, 'Paragraph 3').blur()
  await expect(undo(page)).toBeVisible()
  expect(await asks()).toBe(false)
})

test('the invisible copy of a text is as big as its field, so a wave is under its words', async ({ page, isMobile }) => {
  const long = 'Von 2014 bis 2026 habe ich an einem Dokumentenverarbeitungssystemwicklungsprojekt mitgearbeitet, und zwar „fließend“  mit zwei Leerzeichen.\nNeue Zeile '
  await answerLetters(page, [review({ paragraphs: [{ text: long, facts: [], problems: [] }] })])
  await page.goto('/letters/1')
  await field(page, 'Paragraph 1').focus()
  await page.keyboard.press('Control+End')
  await page.keyboard.press('Enter') // the empty last line needs its height too
  for (const width of [320, 390, 1136, 1280]) {
    await page.setViewportSize({ width, height: 832 })
    const sizes = await text(page).locator('textarea').evaluateAll(all => all.map(one => ({ scroll: one.scrollHeight, height: one.clientHeight, font: Number.parseFloat(getComputedStyle(one).fontSize) })))
    for (const { scroll, height, font } of sizes) {
      expect(scroll, `nothing is cut off at ${width} px`).toBe(height)
      if (isMobile && width < 1136) expect(font, 'with less, a phone zooms into the page').toBeGreaterThanOrEqual(16)
    }
  }
})

test('nobody can type into a letter that is written, approved or has no text', async ({ page }) => {
  const server = await answerLetters(page, [])
  for (const one of [letter('1', writing()), letter('1', { kind: 'exported' }), letter('1', { kind: 'failed', failed_step: 'draft', reason: null }, { paragraphs: [], pages: 0 })]) {
    server.letters = [one]
    await page.goto('/letters/1')
    await expect(field(page, 'Subject')).not.toBeEditable()
  }
})
