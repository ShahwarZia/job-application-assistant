import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { Letter } from '../app/types'
import { answerJobs, answerLetters, edited, job, letter, writing } from './answers'
import { stopClock } from './clock'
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
/** On a phone, the finished page is a tab of its own. */
const openPage = async (page: Page, isMobile: boolean) => { if (isMobile) await page.getByRole('button', { name: 'Finished page' }).tap() }
const picture = (page: Page) => page.getByRole('button', { name: 'Page 1, make it bigger' })

test('a paragraph shows the places of its facts, and the facts while you look at it', async ({ page, isMobile }) => {
  await answerLetters(page, [review()])
  await page.goto('/letters/1')
  await expect(place(page, 'Muster Praxissoftware GmbH')).toBeVisible()
  await expect(text(page).getByText(FACTS.F1!.text)).toHaveCount(0)

  // With the keyboard, on both sizes. On a phone the facts push the text down, so they wait for a tap.
  if (isMobile) {
    await field(page, 'Paragraph 2').focus()
    await page.keyboard.press('Tab')
    await expect(place(page, 'Muster Praxissoftware GmbH')).toBeFocused()
    await expect(text(page).getByText(FACTS.F1!.text)).toHaveCount(0)
    await page.keyboard.press('Enter')
    await expect(text(page).getByText(FACTS.F1!.text)).toBeVisible()
    await place(page, 'Education').tap()
    await expect(text(page).getByText(FACTS.F1!.text)).toBeVisible() // or the text would jump up
    await place(page, 'Muster Praxissoftware GmbH').tap()
    await expect(text(page).getByText(FACTS.F1!.text)).toHaveCount(0)
    return
  }
  await field(page, 'Paragraph 2').focus()
  await expect(text(page).getByText(FACTS.F1!.text)).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(place(page, 'Muster Praxissoftware GmbH')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(field(page, 'Paragraph 3')).toBeFocused()
  await expect(text(page).getByText(FACTS.F2!.text).last()).toBeVisible()
  await expect(text(page).getByText(FACTS.F1!.text)).toHaveCount(0)

  const below = (await text(page).getByText('Ich habe einen Bachelor').first().boundingBox())!
  await field(page, 'Paragraph 2').hover()
  await expect(text(page).getByText(FACTS.F1!.text)).toBeVisible()
  // The facts lie over the notes below, so the letter doesn't move under the mouse.
  expect(await text(page).getByText('Ich habe einen Bachelor').first().boundingBox()).toEqual(below)
})

test('with a problem, the words have a wave and the reason is there, and the facts while you look at it', async ({ page, isMobile }) => {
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
  await expect(text(page).getByText('"60.000" is in none of your facts. Please check it', { exact: true })).toBeVisible()
  await expect(place(page, 'Typed by you')).toBeVisible()
  await expect(text(page).getByText(FACTS.F1!.text)).toHaveCount(0)
  const below = (await field(page, 'Paragraph 2').boundingBox())!
  if (isMobile) await place(page, 'Muster Praxissoftware GmbH').tap()
  else await field(page, 'Paragraph 1').hover()
  await expect(text(page).getByText(FACTS.F1!.text)).toBeVisible()
  if (!isMobile) expect(await field(page, 'Paragraph 2').boundingBox()).toEqual(below) // nothing moves under the mouse
  await expect(page.getByText('the letter needs 2 pages').filter({ visible: true })).toHaveCount(1)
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

test('the finished page gets bigger with a click, and the ad is only loaded when you open it', async ({ page, isMobile }) => {
  await answerLetters(page, [review()])
  await answerJobs(page, [job('1')])
  const ads: string[] = []
  page.on('request', (one) => { if (one.url().endsWith('/api/jobs/1')) ads.push(one.url()) })
  await page.goto('/letters/1')
  await openPage(page, isMobile)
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

test('the old picture stays until the new one is there, and it is freed then', async ({ page, isMobile }) => {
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
  await openPage(page, isMobile)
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

test('if a page can\'t be drawn, it says why, and "Try again" asks again', async ({ page, isMobile }) => {
  await answerLetters(page, [review()])
  let isBroken = true
  await page.route('**/api/letters/1/pages/1', route => isBroken ? route.fulfill({ status: 409, json: { detail: 'the PDF can\'t be made, the terminal says why' } }) : route.fallback())
  await page.goto('/letters/1')
  await openPage(page, isMobile)
  await expect(page.getByText('The PDF can\'t be made, the terminal says why.')).toBeVisible()
  isBroken = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(picture(page)).toBeVisible()
})

test('a letter that is written shows its step here too, and then the text comes by itself', async ({ page, isMobile }) => {
  await page.clock.install()
  const server = await answerLetters(page, [letter('2', writing()), letter('1', { kind: 'queued', before: 1 }, { paragraphs: [], pages: 0 })])
  await page.goto('/letters/1')
  await expect(page.getByText('Waits for 1 letter before it.')).toBeVisible()
  await openPage(page, isMobile)
  await expect(page.getByText('The page comes when the letter is ready.')).toBeVisible()
  if (isMobile) await page.getByRole('button', { name: 'Text' }).tap()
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
  await expect(field(page, 'Paragraph 3')).toBeVisible()
  await stopClock(page)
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
  await expect(page.getByText('Mein neuer Satz', { exact: true }).first()).toBeVisible()
  await page.waitForTimeout(300) // a second message would need a moment to get here
  await expect(page.getByText('Mein neuer Satz', { exact: true })).toHaveCount(1)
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

const approve = (page: Page) => page.getByRole('button', { name: 'Approve and save as PDF' })
const approveAnyway = (page: Page) => page.getByRole('button', { name: 'Approve it anyway' })
const openPdf = (page: Page) => page.getByRole('link', { name: 'Open PDF' })
const comment = (page: Page) => page.getByRole('textbox', { name: 'What should be different?' })
const sendBack = (page: Page) => page.getByRole('button', { name: 'Send back' })
const actions = (server: { decisions: { action: string }[] }) => server.decisions.map(one => one.action)
const typedProblem = (words: string) => ({ words, reason: `"${words}" is in none of your facts`, typed: true })
/** A letter that is longer than the screen, so a problem at its top or end is out of sight. */
const long = (first: Letter['paragraphs'][number]) => [first, ...Array.from({ length: 25 }, (_, index) => ({ text: `Satz ${index}`, facts: [], problems: [] }))]

test('an approval stops once if its own save finds a new problem, and shows it', async ({ page }) => {
  await page.clock.install()
  const server = await answerLetters(page, [review({ paragraphs: long({ text: 'Seit 2021 arbeite ich dort.', facts: ['F1'], problems: [] }) })])
  await page.goto('/letters/1')
  await field(page, 'Paragraph 1').fill('Seit 2014 arbeite ich dort.')
  await field(page, 'Paragraph 26').scrollIntoViewIfNeeded()
  await expect(field(page, 'Paragraph 1')).not.toBeInViewport()
  await approve(page).click()

  const reason = text(page).getByText('"2014" is in none of your facts. Please check it')
  await expect(reason).toBeInViewport()
  await expect(text(page).locator('.pencil-wave')).toBeInViewport()
  await expect(approveAnyway(page)).toBeEnabled()
  expect(actions(server)).toEqual(['edit'])

  await page.clock.runFor(1000) // long enough to read it
  await approveAnyway(page).click()
  await expect(openPdf(page)).toBeVisible()
  expect(server.decisions.at(-1)).toEqual({ action: 'approve', text: '', etag: 'v2' })
})

test('a problem is new if it is another one, although there are not more of them', async ({ page }) => {
  await page.clock.install()
  const server = await answerLetters(page, [review({ paragraphs: [{ text: 'Mein Gehaltswunsch ist 60.000 Euro.', facts: ['T1'], problems: [typedProblem('60.000')] }] })])
  await page.goto('/letters/1')
  await expect(approveAnyway(page)).toBeVisible()
  await page.clock.runFor(1000)
  await field(page, 'Paragraph 1').fill('Seit 2014 arbeite ich dort.')
  await approveAnyway(page).click()
  await expect(text(page).getByText('"2014" is in none of your facts. Please check it')).toBeVisible()
  await expect(text(page).getByText('"60.000" is')).toHaveCount(0)
  await expect(approveAnyway(page)).toBeEnabled()
  expect(actions(server)).toEqual(['edit'])
})

test('after I have corrected a fact, the approval stops and shows the new mark, although the text is the same', async ({ page }) => {
  await page.clock.install()
  const old = { text: 'Ich habe drei Jahre mit Vue 3 gearbeitet.', facts: ['F1'], problems: [] }
  const server = await answerLetters(page, [review({ paragraphs: [old] })])
  await page.goto('/letters/1')
  server.problemsNow = [{ ...old, problems: [{ words: 'drei Jahre', reason: '"drei Jahre" doesn\'t follow from your facts', typed: false }] }]
  await approve(page).click()
  await expect(text(page).locator('.pencil-wave')).toHaveText('drei Jahre')
  await expect(page.getByRole('region', { name: /^Notifications/ })).toContainText('your facts have changed, and the check found a new problem')
  await expect(openPdf(page)).toHaveCount(0)
  await page.clock.runFor(1000)
  await approveAnyway(page).click()
  await expect(openPdf(page)).toBeVisible()
  expect(server.decisions.map(({ action, etag }) => [action, etag])).toEqual([['approve', 'x'], ['approve', 'x']])
})

test('without a new problem, one click approves, also with my last words', async ({ page }) => {
  await page.clock.install()
  const old = { text: 'Seit 2014 arbeite ich dort.', facts: [], problems: [typedProblem('2014')] }
  const server = await answerLetters(page, [review({ paragraphs: [old, { text: 'Eins', facts: [], problems: [] }] })])
  await page.goto('/letters/1')
  await expect(approveAnyway(page)).toBeVisible()
  await page.clock.runFor(1000)
  await field(page, 'Paragraph 2').fill('Zwei')
  await approveAnyway(page).click()
  await expect(openPdf(page)).toBeVisible()
  expect(actions(server)).toEqual(['edit', 'approve'])
  expect(server.letters[0]!.paragraphs[1]!.text).toBe('Zwei')
})

test('a new problem of the whole letter opens the finished page', async ({ page, isMobile }) => {
  await answerLetters(page, [review()])
  await answerJobs(page, [job('1')])
  await page.route('**/api/letters/1/decision', route => route.fulfill({ json: { ...edited(review(), route.request().postDataJSON()), problems: ['the letter needs 2 pages'] } }))
  await page.goto('/letters/1')
  if (!isMobile) await page.getByRole('button', { name: 'Job ad' }).click()
  await field(page, 'Paragraph 3').fill('Eins')
  await (isMobile ? approve(page).tap() : approve(page).click())
  await expect(page.getByRole('region', { name: 'Finished page' }).getByText('the letter needs 2 pages')).toBeInViewport()
})

test('a click is not lost if the letter gets shorter when it leaves a field', async ({ page }) => {
  const server = await answerLetters(page, [review()])
  await page.goto('/letters/1')
  await field(page, 'Paragraph 3').fill('') // below it, everything moves up
  const button = page.getByRole('button', { name: 'Delete this letter' })
  await button.scrollIntoViewIfNeeded()
  const { x, y, width, height } = (await button.boundingBox())!
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  await expect(field(page, 'Paragraph 3')).not.toBeFocused()
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 300))) // a slow finger
  expect(server.decisions).toEqual([])
  await page.mouse.up()
  await expect(page.getByRole('button', { name: 'Keep it' })).toBeVisible()
  await expect(field(page, 'Paragraph 3')).toHaveCount(0)
  expect(actions(server)).toEqual(['edit'])
})

test('no approval goes out if my last words can\'t be saved', async ({ page }) => {
  const server = await answerLetters(page, [review()])
  await page.goto('/letters/1')
  await field(page, 'Paragraph 3').fill('Mein neuer Satz')
  server.isDown = true
  await approve(page).click()
  await expect(page.getByText('Your change is not saved', { exact: true })).toBeVisible()
  await expect(field(page, 'Paragraph 3')).toHaveValue('Mein neuer Satz')
  server.isDown = false
  await expect(approve(page)).toBeEnabled()
  expect(server.decisions).toEqual([])
})

test('an approved letter is locked, and leads to its PDF, the ad and the next letter', async ({ page, isMobile }) => {
  await answerSetup(page)
  await answerLetters(page, [review(), letter('2', { kind: 'review' })])
  await page.goto('/letters/1')
  await field(page, 'Paragraph 3').fill('Eins')
  await field(page, 'Paragraph 3').blur()
  await expect(undo(page)).toBeVisible()
  // With the keyboard, and the focus doesn't get lost with the button.
  await approve(page).focus()
  await page.keyboard.press('Enter')
  await expect(openPdf(page)).toBeFocused()
  await expect(openPdf(page)).toHaveAttribute('href', '/api/letters/1/file')
  await expect(page.getByRole('link', { name: 'Download' })).toHaveAttribute('download', /.*/)
  await expect(page.getByRole('button', { name: 'Approved' })).toBeVisible()
  await expect(page.getByText('Muster GmbH, approved on 1 December')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Apply on arbeitsagentur.de' })).toHaveAttribute('href', 'https://www.arbeitsagentur.de/jobsuche/jobdetail/1')
  if (isMobile) await page.getByRole('button', { name: 'Text' }).tap()
  await expect(field(page, 'Paragraph 3')).not.toBeEditable()
  await expect(undo(page)).toHaveCount(0)
  await expect(page.getByText('Next: Job 2')).toBeVisible()
  await page.getByRole('link', { name: 'Next letter' }).click()
  await expect(page.getByRole('heading', { name: 'Job 2' })).toBeVisible()
  await expect(approve(page)).toBeVisible()
})

test('a letter goes back with a comment, and the new one can go back to the letter before', async ({ page, isMobile }) => {
  await page.clock.install()
  const server = await answerLetters(page, [review()])
  await page.goto('/letters/1')
  await expect(page.getByText('The AI gets this letter with your changes, but not your contact details.')).toBeVisible()
  await expect(sendBack(page)).toBeDisabled()
  await field(page, 'Paragraph 3').fill('Mein eigener Satz.')
  await comment(page).fill('kürzer')
  await page.keyboard.press('Enter')
  await expect(page.getByText('The model is writing it.')).toBeVisible()
  expect(server.decisions.at(-1)).toEqual({ action: 'send_back', text: 'kürzer', etag: 'v2' }) // after my own change
  await expect(field(page, 'Paragraph 3')).not.toBeEditable()
  await expect(approve(page)).toBeDisabled()
  await expect(undo(page)).toHaveCount(0)

  server.letters = [review({ etag: 'new', version: 3, changed_at: '2026-12-01T11:00:00Z', paragraphs: [{ text: 'Der neue Brief', facts: [], problems: [] }] })]
  await page.clock.runFor(2500)
  await expect(field(page, 'Paragraph 1')).toHaveValue('Der neue Brief')
  await page.getByRole('button', { name: isMobile ? /^Back to the letter before/ : 'Back to the letter before' }).click()
  await expect(field(page, 'Paragraph 3')).toHaveValue('Mein eigener Satz.')
  // The step before is still there too.
  await undo(page).click()
  await expect(field(page, 'Paragraph 3')).toHaveValue('Ich habe einen Bachelor in Medieninformatik.')
})

test('if the API refuses a comment, it stays in its field, and a message gives the reason', async ({ page }) => {
  const server = await answerLetters(page, [review()])
  server.refusal = 'your comment has your phone number in it'
  await page.goto('/letters/1')
  await comment(page).fill('Ruf mich an')
  await sendBack(page).click()
  await expect(page.getByText('The letter is not sent back', { exact: true })).toBeVisible()
  await expect(page.getByText('Your comment has your phone number in it.', { exact: true })).toBeVisible()
  await expect(comment(page)).toHaveValue('Ruf mich an')
  await expect(comment(page)).toBeFocused()
})

test('a sentence that the AI has left out goes back above the greeting', async ({ page }) => {
  const sentence = 'Mein Gehaltswunsch ist 60.000 Euro.'
  const plain = (words: string) => ({ text: words, facts: [], problems: [] })
  const paragraphs = [...PARAGRAPHS, plain('Über eine Einladung freue ich mich.'), plain('Mit freundlichen Grüßen')]
  const server = await answerLetters(page, [review({ paragraphs, left_out: [sentence] })])
  const texts = () => server.letters[0]!.paragraphs.map(one => one.text)
  await page.goto('/letters/1')
  await expect(page.getByText('Not in the letter any more:')).toBeVisible()
  await page.getByRole('button', { name: 'Put it back' }).click()
  await expect(page.getByText('Not in the letter any more:')).toHaveCount(0)
  await expect(field(page, 'Paragraph 3')).toHaveValue(`Ich habe einen Bachelor in Medieninformatik. ${sentence}`)
  expect(texts()).toHaveLength(5)
  await undo(page).click() // a normal change
  await expect(field(page, 'Paragraph 3')).toHaveValue('Ich habe einen Bachelor in Medieninformatik.')

  // No paragraph uses a fact.
  server.letters = [review({ paragraphs: ['Guten Tag,', 'Eins', 'Einladung', 'Gruß'].map(plain), left_out: [sentence] })]
  await page.reload()
  await page.getByRole('button', { name: 'Put it back' }).click()
  await expect.poll(texts).toEqual(['Guten Tag,', 'Eins', sentence, 'Einladung', 'Gruß'])
})

test('a letter is deleted after one question', async ({ page }) => {
  const server = await answerLetters(page, [review()])
  await page.goto('/letters/1')
  await page.getByRole('button', { name: 'Delete this letter' }).click()
  await expect(page.getByRole('button', { name: 'Keep it' })).toBeFocused()
  await page.keyboard.press('Enter')
  expect(server.letters).toHaveLength(1)
  await page.getByRole('button', { name: 'Delete this letter' }).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page).toHaveURL('/')
  expect(server.letters).toHaveLength(0)
})

test('a failed letter has its reason and "Try again"', async ({ page }) => {
  await answerLetters(page, [letter('1', { kind: 'failed', failed_step: 'draft', reason: null }, { paragraphs: [], pages: 0 })])
  await page.goto('/letters/1')
  await expect(page.getByText('No model gave an answer')).toBeVisible()
  await expect(approve(page)).toBeDisabled()
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('The model is writing it.')).toBeVisible()
})

test.describe('on a phone', () => {
  test.beforeEach(({ isMobile }) => { test.skip(!isMobile, 'on a desktop, all three stand next to each other') })
  const tab = (page: Page, name: string) => page.getByRole('group', { name: 'View' }).getByRole('button', { name })
  const shown = (page: Page) => page.getByRole('region', { name: 'Finished page' })

  test('the text, the finished page and the ad are three tabs, and "Approve" is always in sight', async ({ page }) => {
    await answerJobs(page, [job('1')])
    const server = await answerLetters(page, [review({ paragraphs: long(PARAGRAPHS[1]!) })])
    const pictures = () => server.asked.filter(path => path.endsWith('/pages/1')).length
    await page.goto('/letters/1')
    await expect(tab(page, 'Text')).toHaveAttribute('aria-pressed', 'true')
    await expect(approve(page)).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('navigation')).toHaveCount(0) // it would cover the button
    await expect(shown(page)).toBeHidden()
    expect(pictures(), 'nobody sees the page yet').toBe(0)

    await tab(page, 'Finished page').tap()
    await expect(picture(page)).toBeVisible()
    await expect(text(page)).toBeHidden()
    await tab(page, 'Job ad').tap()
    await expect(page.getByText('Wir arbeiten mit Vue 3.')).toBeVisible()
    await expect(approve(page)).toBeInViewport({ ratio: 1 })
    await tab(page, 'Finished page').tap()
    await expect(picture(page)).toBeVisible()
    expect(pictures(), 'it is still the same letter').toBe(1)

    await tab(page, 'Text').tap()
    await field(page, 'Paragraph 1').fill('Neu')
    await field(page, 'Paragraph 1').blur()
    await expect(undo(page)).toBeVisible()
    expect(pictures()).toBe(1)
    await tab(page, 'Finished page').tap()
    await expect.poll(pictures).toBe(2)
    await page.locator('main').getByRole('link', { name: 'Home' }).tap()
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  })

  test('an approval that stops shows the problem, whichever tab is open', async ({ page }) => {
    await answerLetters(page, [review()])
    await page.goto('/letters/1')
    await field(page, 'Paragraph 3').fill('Seit 2014 arbeite ich dort.')
    let goOn = () => {}
    const clicked = new Promise<void>((resolve) => { goOn = resolve }) // the check answers after the click
    await page.route('**/api/letters/1/decision', async (route) => { await clicked; await route.fallback() })
    await tab(page, 'Finished page').tap()
    await approve(page).tap()
    goOn()
    await expect(text(page).getByText('"2014" is in none of your facts. Please check it')).toBeInViewport({ ratio: 1 })
  })

  test('after the approval, you see the signed page from its top', async ({ page }) => {
    await answerLetters(page, [review({ paragraphs: long(PARAGRAPHS[1]!) })])
    await page.goto('/letters/1')
    await field(page, 'Paragraph 26').scrollIntoViewIfNeeded()
    await approve(page).tap()
    await expect(tab(page, 'Approved')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport()
    await expect(openPdf(page)).toBeInViewport({ ratio: 1 })
  })

  test('a problem of the whole letter has its reason next to the text too', async ({ page }) => {
    await answerLetters(page, [review({ problems: ['the letter needs 2 pages'] })])
    await page.goto('/letters/1')
    await expect(text(page).getByText('the letter needs 2 pages')).toBeVisible()
  })

  test('the Tab key never stops behind the bar with "Approve"', async ({ page }) => {
    await answerLetters(page, [review({ paragraphs: long(PARAGRAPHS[1]!) })])
    await page.goto('/letters/1')
    const bar = (await approve(page).boundingBox())!.y
    await field(page, 'Company and address').focus()
    for (let step = 0; step < 28; step++) {
      await page.keyboard.press('Tab')
      const bottom = await page.evaluate(() => document.activeElement!.getBoundingClientRect().bottom)
      expect(bottom).toBeLessThanOrEqual(bar)
    }
  })

  test('nothing is wider than a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await answerLetters(page, [review(), letter('2', { kind: 'review' }), letter('3', { kind: 'review' })])
    await page.goto('/letters/1')
    await field(page, 'Paragraph 3').fill('Eins')
    await field(page, 'Paragraph 3').blur()
    await expect(undo(page)).toBeVisible()
    for (const name of ['Text', 'Finished page', 'Job ad']) {
      await tab(page, name).tap()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    }
    await expect(page.getByRole('link', { name: '2 more need you' })).toBeInViewport({ ratio: 1 })
  })
})

test('a long comment takes no room from the finished page', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the two sides are only next to each other on a desktop')
  await answerLetters(page, [review()])
  await page.goto('/letters/1')
  const button = page.getByRole('button', { name: 'Approve and save as PDF' })
  const before = await button.boundingBox()
  await field(page, 'What should be different?').fill('Eine lange Zeile\n'.repeat(12))
  await expect.poll(async () => (await field(page, 'What should be different?').boundingBox())!.height).toBeGreaterThan(120)
  expect(await button.boundingBox()).toEqual(before)
  await expect(field(page, 'Paragraph 1')).toBeInViewport() // the comment never covers the whole letter
})
