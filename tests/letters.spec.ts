import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { answerLetters, letter, writing } from './answers'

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
