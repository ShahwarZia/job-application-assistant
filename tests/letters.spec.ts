import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { answerJobs, answerLetters, job, letter, writing } from './answers'
import { cards, column, head } from './board'
import { answerSetup } from './setup'

test('the menu shows how many letters need you', async ({ page }) => {
  await answerLetters(page, [
    letter('1', { kind: 'review' }),
    letter('2', { kind: 'failed', failed_step: 'draft', reason: 'HTTP 503' }),
    letter('3', { kind: 'exported' }),
    letter('4', writing()),
  ])
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Letters 2 need you' })).toBeVisible()
})

/** Moves the clock of the page over the next pause until the page has asked, so no test waits for it. */
const untilAsked = (page: Page, isDone: () => boolean) => expect.poll(async () => {
  await page.clock.fastForward(2000)
  return isDone()
}).toBe(true)

test('while a letter is written, the page asks only for this one', async ({ page }) => {
  await page.clock.install()
  const server = await answerLetters(page, [letter('1', writing()), letter('2', { kind: 'queued', before: 1 })])
  await page.goto('/')
  await expect(head(page, 'Being written')).toContainText('2') // the list is there
  await untilAsked(page, () => server.asked.filter(path => path === '/letters/1').length > 1)
  expect(server.asked.filter(path => path === '/letters')).toHaveLength(1)

  server.letters = [letter('1', { kind: 'review' }), letter('2', writing())]
  await untilAsked(page, () => server.asked.includes('/letters/2')) // now the next one is written
  await expect(page.getByRole('link', { name: 'Letters 1 need you' })).toBeVisible()

  server.letters = [letter('1', { kind: 'review' }), letter('2', { kind: 'review' })]
  await untilAsked(page, () => server.asked.at(-1) === '/letters')
  await expect(page.getByRole('link', { name: 'Letters 2 need you' })).toBeVisible()
  const asked = server.asked.length
  await page.clock.runFor(10_000)
  await page.waitForTimeout(200) // a question would need a moment to get here
  expect(server.asked).toHaveLength(asked)
})

test('the asking goes on after the API has given no answer', async ({ page }) => {
  await page.clock.install()
  const server = await answerLetters(page, [letter('1', writing())])
  server.isDown = true // from the first question on
  await page.goto('/')
  await untilAsked(page, () => server.asked.length > 1)
  server.isDown = false
  await untilAsked(page, () => server.asked.includes('/letters/1'))

  server.isDown = true
  const asked = server.asked.length
  await untilAsked(page, () => server.asked.length > asked + 2)
  server.letters = [letter('1', { kind: 'review' })]
  server.isDown = false
  await untilAsked(page, () => server.asked.at(-1) === '/letters')
  await expect(page.getByRole('link', { name: 'Letters 1 need you' })).toBeVisible()
})

test('a letter from another tab is there when this tab gets visible', async ({ page }) => {
  const server = await answerLetters(page, [])
  await page.goto('/')
  await expect.poll(() => server.asked).toEqual(['/letters'])
  server.letters = [letter('1', { kind: 'review' })]
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByRole('link', { name: 'Letters 1 need you' })).toBeVisible()
})

test('"Write letter" moves the job, and the next one comes to the front', async ({ page }) => {
  await answerLetters(page, [])
  await answerJobs(page, [job('1'), job('2'), job('3')])
  await page.goto('/')
  await cards(page).nth(1).click()
  await page.getByRole('article', { name: 'Job 2' }).getByRole('button', { name: 'Write letter' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('article', { name: 'Job 3' })).toBeFocused() // the keyboard goes on there
  await expect(cards(page)).toHaveText(['Job 3', 'Job 1'])
  await head(page, 'Being written').click()
  await expect(page.getByRole('article', { name: 'Job 2' })).toBeVisible()
})

test('if a letter can\'t start, a message says why and the job stays', async ({ page }) => {
  const server = await answerLetters(page, [])
  await answerJobs(page, [job('1'), job('2')])
  server.refusal = 'the settings for the model can\'t be used, the terminal says why'
  await page.goto('/')
  await page.getByRole('article').getByRole('button', { name: 'Write letter' }).click()
  const message = page.getByText('The settings for the model can\'t be used, the terminal says why.', { exact: true })
  await expect(message).toBeVisible()
  expect((await message.boundingBox())!.y).toBeLessThan(150) // at the top, so it covers no button
  await expect(cards(page)).toHaveText(['Job 1', 'Job 2'])
  await expect(page.getByRole('article').getByRole('button', { name: 'Write letter' })).toBeEnabled()
})

test('a letter that is written shows its time and its step', async ({ page }) => {
  const since = new Date(Date.now() - 110_000).toISOString()
  const server = await answerLetters(page, [
    letter('1', { kind: 'writing', since, step: null }, {
      paragraphs: [{ text: 'Seit 2018 arbeite ich mit Vue 3. Das ist gut.', facts: [], problems: [{ words: 'Seit 2018', reason: '', typed: false }] }],
    }),
    letter('2', { kind: 'queued', before: 1 }),
  ])
  await answerJobs(page, [])
  await page.goto('/')
  const card = page.getByRole('article', { name: 'Job 1' })
  await expect(card).toContainText('The model is writing it.')
  await expect(card).toContainText(/[12]:\d\d/)
  await expect(card.locator('.pencil-wave')).toHaveText('Seit 2018')

  server.letters = [letter('1', { kind: 'writing', since, step: { kind: 'corrects', version: 1, problems: ['x'] } }), server.letters[1]!]
  await expect(card).toContainText('The check found 1 problem.')
  await cards(page).nth(1).click()
  await expect(page.getByRole('article', { name: 'Job 2' })).toContainText('Waits for 1 letter before it.')
})

test('a failed letter says why, and "Try again" goes on with it', async ({ page }) => {
  await answerLetters(page, [
    letter('1', { kind: 'failed', failed_step: 'draft', reason: 'HTTP 503' }),
    letter('2', { kind: 'review' }),
    letter('3', { kind: 'stopped' }),
  ])
  await answerJobs(page, [])
  await page.goto('/')
  await expect(cards(page)).toHaveText(['Job 2', 'Job 1', 'Job 3'])
  await expect(page.getByRole('article')).toContainText('Muster GmbH, no problems found')
  await expect(page.getByRole('link', { name: 'Review letter' })).toHaveAttribute('href', '/letters/2')

  await page.getByRole('button', { name: 'Job 1 No model gave an answer' }).click()
  const card = page.getByRole('article', { name: 'Job 1' })
  await expect(card).toContainText('No model gave an answer: HTTP 503')
  await card.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('article', { name: 'Job 3' })).toContainText('The app was closed while it was written')
  await head(page, 'Being written').click()
  await expect(page.getByRole('article', { name: 'Job 1' })).toBeVisible()
})

test('an approved letter has its PDF, and only the page on the screen is drawn', async ({ page, isMobile }) => {
  const server = await answerLetters(page, [letter('1', { kind: 'exported' }), letter('2', { kind: 'exported' }), letter('3', { kind: 'review' })])
  await answerJobs(page, [])
  await page.goto('/')
  if (!isMobile) await expect.poll(() => server.asked.filter(path => path.includes('/pages/'))).toEqual(['/letters/1/pages/1'])
  await head(page, 'Approved').click()
  await expect(column(page, 'Approved').getByRole('link', { name: 'Open PDF' })).toHaveAttribute('href', '/api/letters/1/file')
  await expect(page.getByRole('article', { name: 'Job 1' })).toContainText('Sehr geehrte Damen und Herren,')
})

test('the link to the ad opens the job board, but the ads of the demo have no page there', async ({ page, context }) => {
  await context.route('https://www.arbeitsagentur.de/**', route => route.fulfill({ contentType: 'text/html', body: 'the ad' }))
  await answerLetters(page, [])
  await answerJobs(page, [job('1')])
  await page.goto('/')
  await page.getByRole('link', { name: 'Open on arbeitsagentur.de' }).click()
  await expect(page.getByText('This ad is fictional', { exact: true })).toBeVisible()
  expect(context.pages()).toHaveLength(1)

  await answerSetup(page, { demo: false })
  await page.reload()
  const tab = context.waitForEvent('page')
  await page.getByRole('link', { name: 'Open on arbeitsagentur.de' }).click()
  expect((await tab).url()).toBe('https://www.arbeitsagentur.de/jobsuche/jobdetail/1')
})

test('if a search brings nothing new, the old jobs stay and a message says why', async ({ page }) => {
  await answerLetters(page, [])
  const server = await answerJobs(page, [job('1')], '2026-01-01T10:00:00Z')
  server.isDown = true
  await page.goto('/')
  await expect(page.getByText('The job board gave no usable answer.', { exact: true })).toBeVisible()
  await expect(cards(page)).toHaveText(['Job 1'])
})
