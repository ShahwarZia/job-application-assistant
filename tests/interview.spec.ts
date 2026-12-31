import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { Topic } from '../app/types'
import { stopClock } from './clock'
import { answerFacts, answerInterview, CAREER, sentence, topic } from './data'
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
  const my = await answerFacts(page, [], career)
  const server = await answerInterview(page, topics, prepared)
  await page.goto('/data/interview')
  return { setup, server, my }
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
  await expect(page.getByText('The app has no jobs and projects from your CV yet.')).toBeVisible() // I have read one already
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
  await expect(field(page, 'Who are you?')).toBeVisible()
  await stopClock(page)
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
  // The click tries to save again. Without its answer, `refusal` could be gone too early, and the topic would really be skipped.
  const refused = page.waitForResponse(response => response.status() === 409)
  await button(page, 'Skip this topic').click() // not with an answer that isn't saved
  await refused
  await expect(field(page, 'Who are you?')).toHaveValue('Erika, 030 23125042')
  server.refusal = ''
  await field(page, 'Who are you?').fill('A developer')
  await field(page, 'Who are you?').blur()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect.poll(() => saved(server, 'a')).toEqual(['A developer', ''])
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
  await expect(page.getByText('You have no fact yet')).toBeVisible()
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

const MUSTER = { kind: 'work', employer: 'Muster Praxissoftware GmbH' } as const
const OF_JOB = [
  sentence('Den Kalender benutzen Arztpraxen.', [1], { place: MUSTER }),
  sentence('Das spart den Praxen 30 Minuten.', [1], { place: MUSTER, marks: [{ words: '30 Minuten', reason: '30 is not in your answers' }] }),
  sentence('Schwierig war die Suche.', [2], { place: MUSTER }),
]
const JOB_ANSWERED = withAnswers(JOB, 'doctors', 'the search')
const JOB_WRITTEN = { ...JOB_ANSWERED, sentences: OF_JOB }
const tick = (page: Page, number: number) => page.getByRole('checkbox', { name: `Sentence ${number} is true` })
const rows = (page: Page) => page.getByRole('list', { name: 'Sentences' }).getByRole('listitem')
/** The box itself is invisible. You click the pencil in front of it. */
const clickTick = (page: Page, number: number) => rows(page).nth(number - 1).locator('label').click()

test('the AI writes only after my click, I check each sentence next to my words, and those with a tick become facts', async ({ page }) => {
  const { server, setup } = await openInterview(page, [JOB, GAP])
  server.written = OF_JOB
  await expect(button(page, 'Make sentences')).toBeDisabled() // there is nothing to read yet
  await field(page, 'Who uses it?').fill('doctors')
  await field(page, 'What was hard?').fill('the search')
  expect(server.writes).toBe(0)
  await button(page, 'Make sentences').click()
  await expect(rows(page)).toHaveCount(3)
  await expect(heading(page, 'Muster Praxissoftware GmbH')).toBeFocused()
  expect(server.saves.at(-1)).toEqual(['doctors', 'the search'])
  await expect(rows(page).nth(2)).toContainText('You have said:the search')

  await expect(tick(page, 1)).toBeChecked()
  await expect(tick(page, 2)).not.toBeChecked()
  await expect(rows(page).nth(1)).toContainText('30 is not in your answers. Is it true?')
  await field(page, 'Sentence 2').fill('Das spart den Praxen Zeit.')
  await expect(rows(page).nth(1)).not.toContainText('Is it true?')
  await expect(tick(page, 2)).not.toBeChecked() // that is my decision
  await expect(button(page, 'Save 2 facts')).toBeVisible()
  await clickTick(page, 2)
  await clickTick(page, 3)
  await rows(page).first().getByRole('combobox').click()
  await page.getByRole('option', { name: 'Own projects' }).click()
  setup.me = 'ok'
  await button(page, 'Save 2 facts').click()
  await expect(messages(page)).toContainText('2 facts saved')
  await expect(heading(page, 'Since 07/2026')).toBeFocused()
  expect(server.approved).toEqual([[{ text: 'Den Kalender benutzen Arztpraxen.', place: { kind: 'own_project', employer: '' } }, { text: 'Das spart den Praxen Zeit.', place: MUSTER }]])
  expect(server.writes).toBe(1)
})

test('if I change an answer, only its sentences go, and my changes in the others stay', async ({ page }) => {
  const { server } = await openInterview(page, [JOB_WRITTEN])
  await field(page, 'Sentence 3').fill('Schwierig war nur die Suche.')
  await button(page, 'Change my answers').click()
  await expect(page.getByText('If you change an answer, its sentences are deleted.')).toBeVisible()
  await field(page, 'Who uses it?').fill('hospitals')
  await field(page, 'Who uses it?').blur()
  await expect.poll(() => server.saves).toHaveLength(1)
  await button(page, 'Back to the sentences').click()
  await expect(rows(page)).toHaveCount(1)
  await expect(field(page, 'Sentence 1')).toHaveValue('Schwierig war nur die Suche.')
  await expect(messages(page)).toHaveCount(0)
})

test('the page says before the click that new sentences replace my changes', async ({ page }) => {
  const { server } = await openInterview(page, [JOB_WRITTEN])
  server.written = OF_JOB
  const note = page.getByText('If the AI writes them again, your changes are gone.')
  await button(page, 'Change my answers').click()
  await expect(button(page, 'Write them again')).toBeVisible()
  await expect(note).toHaveCount(0)
  await button(page, 'Back to the sentences').click()
  await field(page, 'Sentence 1').fill('Mein Satz.')
  await expect(note).toHaveCount(0) // nothing here writes them again
  await button(page, 'Change my answers').click()
  await expect(note).toBeVisible()
  await button(page, 'Write them again').click()
  await expect(field(page, 'Sentence 1')).toHaveValue('Den Kalender benutzen Arztpraxen.')
})

test('the AI asks back once, and I can answer or ignore it', async ({ page }) => {
  const { server } = await openInterview(page, [JOB_ANSWERED, GAP])
  server.written = OF_JOB.slice(0, 1)
  server.more = ['What did they do before?']
  await button(page, 'Make sentences').click()
  await expect(page.getByText('One more question: What did they do before?')).toBeVisible()
  await expect(button(page, 'Save 1 fact')).toBeVisible()
  await field(page, 'What did they do before?').fill('paper')
  await expect(button(page, 'Save 1 fact without it')).toBeVisible()
  await button(page, 'Write them again with my new answer').click()
  await expect.poll(() => server.writes).toBe(2)
  expect(server.saves.at(-1)).toEqual(['doctors', 'the search', 'paper'])
  await expect(button(page, 'Save 1 fact')).toBeVisible() // the AI has read it, also if no sentence uses it
})

test('without a sentence, I can tell more or finish without a fact, and that is never the green button', async ({ page }) => {
  const { server } = await openInterview(page, [JOB_ANSWERED, GAP])
  await button(page, 'Make sentences').click()
  await expect(page.getByText('The AI has found no new fact in your answers.')).toBeVisible()
  await field(page, 'Who uses it?').fill('doctors in Berlin')
  await expect(page.getByText('The AI has found no new fact in your answers.')).toHaveCount(0)
  await button(page, 'Make sentences').click()
  await expect(button(page, 'Finish without a fact')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await button(page, 'Finish without a fact').click()
  await expect(messages(page)).toContainText('Done, without a new fact')
  await expect(heading(page, 'Since 07/2026')).toBeVisible()
  expect(server.approved).toEqual([[]])
})

test('without any tick, "Save" says that no fact comes out of it, and it isn\'t green', async ({ page }) => {
  await openInterview(page, [JOB_WRITTEN])
  await expect(tick(page, 1)).toBeChecked()
  await clickTick(page, 1)
  await clickTick(page, 3)
  await expect(button(page, 'Finish without a fact')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
})

test('I go on with another topic while the AI writes, and its answer doesn\'t take me back', async ({ page, isMobile }) => {
  const { server } = await openInterview(page, [JOB_ANSWERED, withAnswers(GAP, 'a course')])
  server.written = OF_JOB
  let release = () => {}
  server.before = () => new Promise<void>((resolve) => { release = resolve })
  const asked = page.waitForRequest('**/sentences')
  await button(page, 'Make sentences').click()
  await asked
  server.before = undefined
  await openTopic(page, isMobile, /Since/)
  await field(page, 'What have you done since').fill('a course about websites')
  await field(page, 'What have you done since').blur()
  await expect.poll(() => saved(server, 'c')).toEqual(['a course about websites']) // it doesn't wait for the AI
  if (isMobile) await page.locator('summary').click()
  const job = page.getByRole('list', { name: 'Topics' }).getByRole('button', { name: /Muster/ })
  await expect(job).toContainText('The AI writes ...')
  await field(page, 'What have you done since').focus()
  release()
  await expect(job).toContainText('please check')
  await expect(field(page, 'What have you done since')).toBeFocused()
  await expect(page).toHaveURL(/\?topic=c$/)
  await job.click()
  await expect(rows(page)).toHaveCount(3)
})

test('if the AI gives no sentences, the reason is there and nothing is lost', async ({ page }) => {
  const { server } = await openInterview(page, [JOB_ANSWERED])
  await expect(field(page, 'Who uses it?')).toHaveValue('doctors')
  server.refusal = 'the model gave no usable answer, the terminal says why'
  await button(page, 'Make sentences').click()
  await expect(page.getByRole('alert')).toHaveText('The model gave no usable answer, the terminal says why.')
  await expect(field(page, 'Who uses it?')).toHaveValue('doctors')
  await expect(button(page, 'Make sentences')).toBeEnabled()
})

test('a second click on "Save" is no mistake, also if the answer to the first one gets lost', async ({ page }) => {
  const { server, my } = await openInterview(page, [JOB_WRITTEN, GAP])
  await button(page, 'Save 2 facts').dblclick()
  await expect(messages(page)).toContainText('2 facts saved')
  await expect(page.getByRole('alert').filter({ hasText: 'done' })).toHaveCount(0)
  expect(server.approved).toHaveLength(1)

  server.topics = [JOB_WRITTEN, GAP]
  server.getsLost = true
  my.facts = [OF_JOB[0]!, OF_JOB[2]!].map(({ text, place }, i) => ({ id: `F${i + 1}`, text, place }))
  await page.goto('/data/interview?topic=b')
  await button(page, 'Save 2 facts').click()
  await expect(messages(page)).toContainText('2 facts saved')
  await expect(heading(page, 'Since 07/2026')).toBeVisible()
  await expect(page.locator('main').getByRole('alert')).toHaveCount(0)
})

test('if another window has finished the topic, I can copy my sentences that are no facts', async ({ page }) => {
  const { server, my } = await openInterview(page, [JOB_WRITTEN, GAP])
  await field(page, 'Sentence 1').fill('Mein Satz.')
  server.topics = [{ ...JOB, state: 'done' }, GAP]
  my.facts = [{ id: 'F1', text: OF_JOB[2]!.text, place: MUSTER }]
  await button(page, 'Save 2 facts').click()
  await expect(messages(page)).toHaveCount(1)
  await expect(messages(page)).toContainText('Your sentence is not saved, because another window has finished this topicMein Satz.')
  await expect(page.getByText('This topic is done.')).toBeVisible()
  await expect(page.locator('main').getByRole('alert')).toHaveCount(0)
})

test('a sentence that is too long or has my phone number is refused, and my text stays', async ({ page }) => {
  const { server } = await openInterview(page, [JOB_WRITTEN])
  await field(page, 'Sentence 1').fill('x'.repeat(401))
  await expect(rows(page).first()).toContainText('401 characters, and 400 are the most.')
  await expect(button(page, 'Save 2 facts')).toBeDisabled()
  await field(page, 'Sentence 1').fill('030 23125042')
  server.refusal = 'your sentence holds your contact details (phone), and they must not go to a model. Take them out first'
  await button(page, 'Save 2 facts').click()
  await expect(page.locator('main').getByRole('alert')).toContainText('Your sentence holds your contact details (phone)')
  await expect(field(page, 'Sentence 1')).toHaveValue('030 23125042')
})
