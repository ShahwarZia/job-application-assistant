import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { Topic } from '../app/types'
import { answerFacts, answerInterview, CAREER, topic } from './data'
import { answerSetup } from './setup'

const ABOUT = topic('a', ['Who are you?', 'What do you like?'])
const JOB = topic('b', ['Who uses it?', 'What was hard?'], { kind: 'station', station: CAREER.stations[0]! })
const GAP = topic('c', ['What have you done since 07/2026?'], { kind: 'gap', gap: { start: '07/2026' } })
const withAnswers = (one: Topic, ...answers: string[]): Topic => ({ ...one, questions: one.questions.map((question, i) => ({ ...question, answer: answers[i] ?? '' })) })
const saved = (server: { topics: Topic[] }, id: string) => server.topics.find(one => one.id === id)!.questions.map(question => question.answer)

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page, name: string) => page.getByRole('textbox', { name })
const heading = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 })
const messages = (page: Page) => page.getByRole('region', { name: /^Notifications/ }).getByRole('listitem')
/** On a phone, the list is folded in above the topic. */
async function openTopic(page: Page, isMobile: boolean, name: RegExp) {
  if (isMobile) await page.locator('summary').click()
  await page.getByRole('list', { name: 'Topics' }).getByRole('button', { name }).click()
}

async function openInterview(page: Page, topics = [ABOUT, JOB, GAP], { career = CAREER as typeof CAREER | null, prepared = topics } = {}) {
  const setup = await answerSetup(page)
  await answerFacts(page, [], career)
  const server = await answerInterview(page, topics, prepared)
  await page.goto('/data/interview')
  return { setup, server }
}

test('the questions come only after my click, and the first topic opens', async ({ page, isMobile }) => {
  const { server } = await openInterview(page, [], { prepared: [ABOUT, topic('x', []), GAP] })
  await expect(heading(page, 'Interview')).toBeVisible()
  expect(server.asked).toBe(0)
  await button(page, 'Prepare my questions').click()
  await expect(heading(page, 'About you')).toBeVisible()
  await expect(page).toHaveURL(/\?topic=a$/)
  expect(server.asked).toBe(1)
  if (isMobile) await page.locator('summary').click()
  await expect(page.getByRole('list', { name: 'Topics' }).getByRole('listitem')).toHaveText([/About you/, /Since/]) // my facts say all of the one without a question
})

test('without a career, the way goes to my CV', async ({ page }) => {
  await openInterview(page, [], { career: null })
  await expect(page.getByRole('link', { name: 'First your CV' })).toHaveAttribute('href', '/data/cv')
  await expect(button(page, 'Prepare my questions')).toHaveCount(0)
})

test('if the AI gives no answer, the reason is there and I can try again', async ({ page }) => {
  const { server } = await openInterview(page, [], { prepared: [ABOUT] })
  server.refusal = 'the model gave no usable answer, the terminal says why'
  await button(page, 'Prepare my questions').click()
  await expect(page.getByRole('alert')).toHaveText('The model gave no usable answer, the terminal says why.')
  server.refusal = ''
  await button(page, 'Prepare my questions').click()
  await expect(heading(page, 'About you')).toBeVisible()
})

test('my answer is saved 1.5 seconds after the last key, and when I leave the field', async ({ page }) => {
  await page.clock.install()
  const { server } = await openInterview(page)
  await field(page, 'Who are you?').fill('A developer ')
  await page.clock.runFor(1400)
  expect(server.saves).toEqual([])
  await page.clock.runFor(200)
  await expect.poll(() => server.saves).toEqual([['A developer', '']])
  await expect(field(page, 'Who are you?')).toHaveValue('A developer ') // or my next word would stick to it
  await field(page, 'What do you like?').fill('Vue')
  await field(page, 'Who are you?').focus()
  await expect.poll(() => server.saves.at(-1)).toEqual(['A developer', 'Vue'])
  expect(server.saves).toHaveLength(2)
})

test('my last words are saved when I change the topic or the page, and Back opens the topic from before', async ({ page, isMobile }) => {
  const { server } = await openInterview(page)
  await field(page, 'Who are you?').fill('A developer')
  await openTopic(page, isMobile, /Muster Praxissoftware/)
  await expect(heading(page, 'Muster Praxissoftware GmbH')).toBeFocused()
  await expect.poll(() => saved(server, 'a')).toEqual(['A developer', ''])
  await field(page, 'What was hard?').fill('The calendar')
  await page.goBack()
  await expect(heading(page, 'About you')).toBeVisible()
  await expect(field(page, 'Who are you?')).toHaveValue('A developer')
  await expect.poll(() => saved(server, 'b')).toEqual(['', 'The calendar'])
  await field(page, 'What do you like?').fill('Vue')
  await page.locator('main').getByRole('link', { name: 'My data' }).click()
  await expect(heading(page, 'My data')).toBeVisible()
  await expect(page).toHaveURL(/\/data$/)
  await expect.poll(() => saved(server, 'a')).toEqual(['A developer', 'Vue'])
})

test('what I type during a save stays, and it is saved after it', async ({ page }) => {
  const { server } = await openInterview(page)
  let release = () => {}
  server.before = () => new Promise<void>((resolve) => { release = resolve })
  const mine = field(page, 'Who are you?')
  await mine.fill('one')
  const first = page.waitForRequest('**/answers')
  await mine.blur()
  await first
  await mine.fill('one two')
  await mine.blur()
  server.before = undefined
  release()
  await expect.poll(() => server.saves).toEqual([['one', ''], ['one two', '']])
  await expect(mine).toHaveValue('one two')
  await expect(messages(page)).toHaveCount(0)
})

test('if the API refuses my answer, the reason is there, my text stays, and no console holds it', async ({ page }) => {
  const logs: string[] = []
  page.on('console', message => logs.push(message.text()))
  const { server } = await openInterview(page)
  server.refusal = 'your answer holds your contact details (phone), and they must not go to a model. Take them out first'
  await field(page, 'Who are you?').fill('Erika, 030 23125042')
  await field(page, 'Who are you?').blur()
  await expect(page.getByRole('alert')).toContainText('Your answer holds your contact details (phone)')
  await button(page, 'Skip this topic').click() // not with an answer that isn't saved
  await expect(field(page, 'Who are you?')).toHaveValue('Erika, 030 23125042')
  server.refusal = ''
  await field(page, 'Who are you?').fill('A developer')
  await field(page, 'Who are you?').blur()
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(saved(server, 'a')).toEqual(['A developer', ''])
  expect(logs.join()).not.toMatch(/Erika|23125042|developer/)
})

test('if a save fails, the browser asks before it closes the tab, also from another page', async ({ page }) => {
  const { server } = await openInterview(page)
  await expect(field(page, 'Who are you?')).toBeVisible()
  server.isDown = true
  await field(page, 'Who are you?').fill('A developer')
  await page.locator('main').getByRole('link', { name: 'My data' }).click()
  await expect(heading(page, 'My data')).toBeVisible()
  const asked = page.waitForEvent('dialog')
  await page.close({ runBeforeUnload: true })
  const dialog = await asked
  expect(dialog.type()).toBe('beforeunload')
  await dialog.dismiss()
  server.isDown = false
  await page.goBack()
  await expect(field(page, 'Who are you?')).toHaveValue('A developer')
  await expect.poll(() => saved(server, 'a')).toEqual(['A developer', ''])
})

test('my save never deletes what another window has answered', async ({ page }) => {
  const { server } = await openInterview(page)
  await expect(field(page, 'Who are you?')).toBeVisible()
  server.topics = [withAnswers(ABOUT, '', 'Theirs'), JOB, GAP]
  await field(page, 'Who are you?').fill('Mine')
  await field(page, 'Who are you?').blur()
  await expect(field(page, 'What do you like?')).toHaveValue('Theirs')
  await expect.poll(() => saved(server, 'a')).toEqual(['Mine', 'Theirs'])
  await expect(messages(page)).toHaveCount(0)
})

test('if both windows have changed the same answer, the saved one stays, and I can copy mine', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const { server } = await openInterview(page)
  await expect(field(page, 'Who are you?')).toBeVisible()
  server.topics = [withAnswers(ABOUT, 'Theirs'), JOB, GAP]
  await field(page, 'Who are you?').fill('Mine')
  await field(page, 'Who are you?').blur()
  await expect(field(page, 'Who are you?')).toHaveValue('Theirs')
  await expect(messages(page)).toContainText('Your answer is not saved, because another window has changed this topic')
  await expect(messages(page)).toContainText('Who are you?')
  await button(page, 'Copy it').click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Mine')
  expect(server.saves).toEqual([])
})

test('with other questions, my text never goes to the wrong one', async ({ page, isMobile }) => {
  const { server } = await openInterview(page)
  await openTopic(page, isMobile, /Muster Praxissoftware/)
  await field(page, 'Who uses it?').fill('Doctors')
  // As many as before, so the API would take it.
  server.topics = [ABOUT, topic('b', ['What was hard?', 'Who tested it?'], { kind: 'station', station: CAREER.stations[0]! }), GAP]
  await field(page, 'Who uses it?').blur()
  await expect(messages(page)).toContainText('Doctors')
  await expect(field(page, 'Who tested it?')).toHaveValue('')
  await expect(field(page, 'What was hard?')).toHaveValue('')
  expect(server.saves).toEqual([])
})

test('when I come back to the tab, it shows what another window has done', async ({ page }) => {
  const { server } = await openInterview(page)
  await expect(field(page, 'Who are you?')).toHaveValue('')
  server.topics = [withAnswers(ABOUT, 'Theirs'), JOB, GAP]
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(field(page, 'Who are you?')).toHaveValue('Theirs')
})

test('I can skip each topic without a reason, and bring it back with its answers', async ({ page, isMobile }) => {
  const { server } = await openInterview(page)
  await field(page, 'Who are you?').fill('A developer')
  await button(page, 'Skip this topic').click()
  await expect(heading(page, 'Muster Praxissoftware GmbH')).toBeFocused()
  await button(page, 'Skip this topic').click()
  await expect(heading(page, 'Since 07/2026')).toBeVisible()
  await button(page, 'Skip this topic').click()
  await expect(heading(page, 'That\'s all')).toBeVisible()
  await expect(page.getByText('You have no facts for your letters.')).toBeVisible()
  expect(server.topics.map(one => one.state)).toEqual(['skipped', 'skipped', 'skipped'])

  await openTopic(page, isMobile, /About you/)
  await expect(page.getByText('You have skipped this topic. Your answers are still here.')).toBeVisible()
  await button(page, 'Bring it back').click()
  await expect(field(page, 'Who are you?')).toHaveValue('A developer')
  await expect(heading(page, 'About you')).toBeFocused()
})

test('a topic that is done says so, and I can answer it again', async ({ page, isMobile }) => {
  await openInterview(page, [{ ...ABOUT, state: 'done' }, JOB])
  await expect(heading(page, 'Muster Praxissoftware GmbH')).toBeVisible()
  await openTopic(page, isMobile, /About you \(done\)/)
  await expect(page.getByRole('link', { name: 'My facts' })).toHaveAttribute('href', '/data/facts')
  await button(page, 'Answer it again').click()
  await expect(field(page, 'Who are you?')).toHaveValue('')
})

test('after a new CV, I look for new questions, and my answers stay', async ({ page, isMobile }) => {
  const { server } = await openInterview(page, [ABOUT, JOB])
  await field(page, 'Who are you?').fill('A developer')
  await expect(heading(page, 'About you')).toBeVisible()
  server.prepared = [withAnswers(ABOUT, 'A developer'), JOB, GAP]
  if (isMobile) await page.locator('summary').click()
  await page.getByRole('button', { name: 'New CV? Look for new questions' }).click()
  await expect(page.getByRole('list', { name: 'Topics' }).getByRole('listitem')).toHaveCount(3)
  await expect(field(page, 'Who are you?')).toHaveValue('A developer')
  expect(server.saves).toEqual([['A developer', '']]) // before it asks, or the API could change the questions
})
