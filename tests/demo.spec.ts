import { expect, test } from '@playwright/test'
import type { APIRequestContext, Page } from '@playwright/test'
import type { Letter, Topic } from '../app/types'
import { cards, column, head } from './board'
import { CAREER, drag, ERIKA, PROFILE } from './data'

// These tests change the demo. So they run one after the other, and each one starts anew.
test.beforeEach(async ({ request }) => {
  const setup = await (await request.get('/api/setup')).json()
  expect(setup.demo, 'only the demo may lose its letters').toBe(true)
  for (const { run_id } of await (await request.get('/api/letters')).json()) await request.delete(`/api/letters/${run_id}`)
  for (const [path, data] of [['contact', ERIKA], ['profile', PROFILE], ['career', CAREER]] as const) await request.put(`/api/${path}`, { data })
  await request.post('/api/jobs/search', { data: {} }) // the words of the profile
  for (const { ref } of (await (await request.get('/api/jobs')).json()).jobs) await request.post('/api/jobs/hidden', { data: { ref, hidden: false } })
})

/** The jobs on the page Jobs. */
const rows = (page: Page) => page.getByRole('list', { name: 'Jobs', exact: true }).locator('> li')

/** Writes a letter without the page, for a test that begins with a finished one. */
async function writeLetter(request: APIRequestContext, ref = '10000-0000000001-S'): Promise<Letter> {
  const { run_id } = await (await request.post('/api/letters', { data: { ref } })).json()
  const read = async (): Promise<Letter> => (await request.get(`/api/letters/${run_id}`)).json()
  await expect.poll(async () => (await read()).state.kind, { timeout: 40_000 }).toBe('review')
  return read()
}

test('my new address is saved, also after a reload', async ({ page }) => {
  await page.goto('/data/contact')
  const street = page.getByLabel('Street and number')
  await expect(street).toHaveValue('Musterweg 12')
  await street.fill('Beispielstraße 5')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'My data', level: 1 })).toBeVisible()
  await page.goto('/data/contact')
  await expect(street).toHaveValue('Beispielstraße 5')
  await expect(page.getByLabel('First and last name')).toHaveValue('Erika Mustermann')
})

test('the app hides what it knows of my CV, and saves what I take from the rest', async ({ page, request }) => {
  await page.goto('/data/cv')
  const text = 'Erika Musterman 🎨\nMusterweg 12, 10115 Berlin\nerika.mustermann@example.com | 030 23125042\n\n2021 – 2026 Softwareentwicklerin, Vue 3 und TypeScript\n'
  await page.locator('input[type=file]').setInputFiles({ name: 'cv.md', mimeType: 'text/markdown', buffer: Buffer.from(text) })
  await expect(page.getByRole('button', { name: /^Hidden:/ })).toHaveText(['Erika', 'Musterman', 'Musterweg 12', '10115 Berlin', 'erika.mustermann@example.com', '030 23125042'])
  const sent = page.waitForRequest('**/api/profile/draft')
  await page.getByRole('button', { name: 'Send this text to the AI' }).click()
  expect((await sent).postDataJSON().text.trim()).toBe('🎨\n ,  \n  |  \n\n2021 – 2026 Softwareentwicklerin, Vue 3 und TypeScript')
  await expect(page.getByRole('heading', { name: 'What the AI has found' })).toBeVisible()
  await page.getByRole('region', { name: 'Skills' }).getByText('Git').click() // not in the new CV
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'My data', level: 1 })).toBeVisible()
  const profile = await (await request.get('/api/profile')).json()
  expect(profile).toEqual({ ...PROFILE, skills: PROFILE.skills.filter(skill => skill !== 'Git') })
})

test('the skill that I drag to the front is the first one on Home and Jobs, without a reload', async ({ page }) => {
  const badges = () => page.getByRole('list', { name: 'Your skills in this ad' }).first().getByRole('listitem')
  await page.goto('/')
  await expect(badges()).toHaveText(['Vue 3', 'TypeScript', 'Node.js', 'Playwright'])
  await page.getByRole('link', { name: 'My data' }).click()
  const skills = page.getByRole('list', { name: 'Your skills in order' }).getByRole('listitem')
  await drag(page, skills.filter({ hasText: 'Playwright' }), skills.first())
  await expect(skills.first()).toHaveText('Playwright')
  await page.getByRole('button', { name: 'Remove Node.js' }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Home' }).click()
  await expect(badges()).toHaveText(['Playwright', 'Vue 3', 'TypeScript'])
  await page.getByRole('link', { name: 'Jobs', exact: true }).click()
  await expect(badges()).toHaveText(['Playwright', 'Vue 3', 'TypeScript'])
  await page.reload()
  await expect(badges()).toHaveText(['Playwright', 'Vue 3', 'TypeScript'])
})

test('I add a fact, give it another place and delete it, and my other facts stay', async ({ page, request }) => {
  const facts = async () => (await (await request.get('/api/facts')).json()) as { text: string, place: { kind: string } }[]
  const before = await facts()
  const mine = { old: 'Ich lerne gern neue Sprachen.', new: 'Ich lerne gern neue Programmiersprachen.' }
  await page.goto('/data/facts')
  await page.getByRole('region', { name: 'About you' }).getByRole('button', { name: 'Add a fact' }).click()
  const field = page.getByRole('textbox', { name: 'A fact about you' })
  await field.fill(`${mine.old} Tel. ${ERIKA.phone}`)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('alert')).toContainText('Your fact holds your contact details (phone)')
  await field.fill(mine.old)
  await page.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('button', { name: `Change: ${mine.old}` }).click()
  await field.fill(mine.new)
  await page.getByRole('combobox', { name: 'Where it belongs' }).click()
  await page.getByRole('option', { name: 'Education' }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await page.reload()
  await page.getByRole('region', { name: 'Education' }).getByRole('button', { name: `Change: ${mine.new}` }).click()
  expect((await facts()).filter(fact => fact.text === mine.new).map(fact => fact.place.kind)).toEqual(['education'])
  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByRole('button', { name: `Change: ${mine.new}` })).toHaveCount(0)
  expect(await facts()).toEqual(before)
})

test('my answer in the interview is still there after a reload, and a skipped topic comes back', async ({ page }) => {
  await page.goto('/data/interview')
  await page.getByRole('list', { name: 'Topics' }).getByRole('button', { name: 'Rezepte-App' }).click()
  await expect(page.getByRole('heading', { name: 'Rezepte-App', level: 1 })).toBeVisible()
  const field = page.getByRole('textbox').first()
  const before = await field.inputValue()
  const saved = page.waitForResponse('**/answers')
  await field.fill('for my family, and for friends')
  expect((await saved).status()).toBe(200)
  await page.reload()
  await expect(field).toHaveValue('for my family, and for friends')
  await field.fill(before)
  await page.getByRole('button', { name: 'Skip this topic' }).click()
  await expect(page.getByRole('heading', { name: 'Your skills', level: 1 })).toBeVisible()
  await page.goBack()
  await page.getByRole('button', { name: 'Bring it back' }).click()
  await expect(field).toHaveValue(before)
})

test('the sentences of the interview become facts, but not the one with a mark', async ({ page, request }) => {
  const facts = async () => (await (await request.get('/api/facts')).json()) as { id: string, text: string }[]
  // Open and answered, also if an earlier run has finished it already.
  const { topics } = await (await request.get('/api/interview')).json() as { topics: Topic[] }
  const topic = `/api/interview/topics/${topics.find(one => one.station?.kind === 'work')!.id}`
  await request.post(`${topic}/skip`, { data: { skipped: false } })
  await request.put(`${topic}/answers`, { data: { answers: ['', ''] } }) // the sentences of an earlier run go with their answers
  await request.put(`${topic}/answers`, { data: { answers: ['before they had paper and an excel list, now everybody sees all appointments at once', 'first week we programmed together, then small tasks and i looked at the code every day'] } })
  const before = await facts()
  await page.goto('/data/interview')
  await page.getByRole('list', { name: 'Topics' }).getByRole('button', { name: 'Muster Praxissoftware GmbH' }).click()
  await page.getByRole('button', { name: 'Make sentences' }).click()
  const sentences = page.getByRole('list', { name: 'Sentences' }).getByRole('listitem')
  await expect(sentences).toHaveCount(3)
  await expect(sentences.filter({ hasText: 'Is it true?' })).toHaveCount(1)
  await page.getByRole('button', { name: 'Save 2 facts' }).click()
  await expect(page.getByRole('region', { name: /^Notifications/ })).toContainText('2 facts saved')
  await page.locator('main').getByRole('link', { name: 'My data' }).click()
  const now = await facts()
  expect(now).toHaveLength(before.length + 2)
  expect(now.map(fact => fact.text).join()).not.toContain('30 Minuten')
  // The other tests need her facts as they were.
  for (const { id } of now.filter(fact => !before.some(old => old.id === fact.id))) await request.delete(`/api/facts/${id}`)
})

test('Home shows the found jobs, with my skills in the ad', async ({ page }) => {
  await page.goto('/')
  await expect(head(page, 'Found')).toHaveAttribute('aria-expanded', 'true')
  const card = page.getByRole('article', { name: 'Frontend Entwickler Vue und TypeScript' })
  await expect(card).toContainText('Beispiel Kliniksoftware GmbH, Berlin')
  await expect(card).toContainText('4 of your skills')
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

test('on the page Jobs, the ad that has opened by itself stays while its letter is written', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/jobs')
  await expect(rows(page)).toHaveCount(6)
  await expect(rows(page).last()).toContainText('asks for English C2')
  const card = page.getByRole('article', { name: 'Frontend Entwickler Vue und TypeScript' })
  await card.getByRole('button', { name: 'Write letter' }).click()
  await expect(card).toContainText('The model is writing it.')
  await expect(card).toContainText(/0:0\d/)
  await expect(rows(page).first()).toContainText('Being written')
  await expect(card.getByRole('link', { name: 'Review letter' })).toBeVisible({ timeout: 40_000 })
  await expect(rows(page).first()).toContainText('Needs you')
})

test('my own search finds one job, also after a reload, and that of my profile finds all again', async ({ page }) => {
  await page.goto('/jobs')
  await expect(rows(page)).toHaveCount(6)
  await page.getByRole('button', { name: 'Change' }).click()
  const form = page.getByRole('form', { name: 'Search' })
  const deletes = form.getByRole('button', { name: /Entwickler|entwickler/ })
  const count = await deletes.count()
  expect(count).toBeGreaterThan(0)
  await form.getByText('Words or job titles').click()
  await expect(form.getByLabel('Words or job titles')).toBeFocused()
  await expect(deletes).toHaveCount(count) // the click on the label has deleted nothing
  for (let left = count; left; left--) await deletes.first().click()
  await form.getByLabel('Words or job titles').fill('Python')
  await form.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(rows(page)).toHaveCount(1)
  await page.reload()
  await expect(page.getByText('Python within 25 km of Berlin')).toBeVisible()
  await expect(rows(page)).toHaveCount(1)

  // Only with the keyboard: a place where the demo has nothing.
  await page.getByRole('button', { name: 'Change' }).focus()
  await page.keyboard.press('Enter')
  await expect(form.getByLabel('Words or job titles')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(form.getByLabel('Place')).toBeFocused()
  await page.keyboard.type('Hamburg')
  await page.keyboard.press('Enter')
  await expect(page.getByText('No jobs found. The demo only has six, all in Berlin.')).toBeVisible()

  await page.getByRole('button', { name: 'Change' }).click()
  await page.getByRole('button', { name: 'Search with my profile' }).click()
  await expect(rows(page)).toHaveCount(6)
})

test('if the job board gives no answer, my words are still in the fields and the old jobs are there', async ({ page }) => {
  await page.route('**/api/jobs/search', route => route.fulfill({ status: 502, json: { detail: 'the job board gives no answer' } }))
  await page.goto('/jobs')
  await expect(rows(page)).toHaveCount(6)
  await page.getByRole('button', { name: 'Change' }).click()
  const form = page.getByRole('form', { name: 'Search' })
  await form.getByLabel('Place').fill('Hamburg')
  await form.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(form.getByRole('alert')).toHaveText('The job board gives no answer.')
  await expect(form.getByLabel('Place')).toHaveValue('Hamburg')
  await expect(rows(page)).toHaveCount(6)
  await form.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByText('The job board gives no answer. These jobs are from today at')).toBeVisible()
})

test('a job that is not for me goes into its own tab, and comes back from there', async ({ page }) => {
  await page.goto('/jobs')
  const title = 'Frontend Entwickler Vue und TypeScript'
  await page.getByRole('article', { name: title }).getByRole('button', { name: 'Not for me' }).click()
  await expect(rows(page)).toHaveCount(5)
  await expect(page.getByRole('article', { name: 'Webentwickler für barrierefreie Formulare' })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: '1 not for me' }).click()
  await page.getByRole('article', { name: title }).getByRole('button', { name: 'Put it back on the list' }).click()
  await expect(rows(page)).toHaveCount(6)
  await expect(page.getByRole('button', { name: '1 not for me' })).toHaveCount(0)
})

test('the switch hides the job that asks for better English, here and on Home, also after a reload', async ({ page }) => {
  await page.goto('/jobs')
  await rows(page).last().getByRole('link').click()
  await expect(page.getByRole('article').locator('.pencil-wave').first()).toContainText('Englisch')
  const hide = page.getByRole('switch', { name: 'Hide 1 job that asks for better English' })
  await hide.focus()
  await page.keyboard.press('Space')
  await expect(rows(page)).toHaveCount(5)
  await page.reload()
  await expect(rows(page)).toHaveCount(5)
  await expect(hide).toBeChecked()
  await page.getByRole('link', { name: 'Home' }).click()
  await expect(head(page, 'Found')).toHaveText(/5/)
  await page.getByRole('link', { name: 'Jobs', exact: true }).click()
  await hide.click()
  await expect(rows(page)).toHaveCount(6)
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
  await text.getByRole('textbox', { name: 'Paragraph 3' }).hover()
  await expect(text.getByText('Ich habe den Kalender gebaut, in dem die Praxen')).toBeVisible()
  await expect.poll(() => page.getByRole('button', { name: 'Page 1, make it bigger' }).locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)

  // As if another window had changed it: a wrong year, and a sentence that no fact shows.
  const changed = paragraphs.map(one => one.text.replace('2021', '2014').replace('gut Englisch.', 'gut Englisch. Mein Gehaltswunsch ist 60.000 Euro.')).join('\n\n')
  expect((await request.post(`/api/letters/${run_id}/decision`, { data: { action: 'edit', text: changed, etag } })).status()).toBe(200)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(text.locator('.pencil-wave')).toHaveText(['2014', '60.000'])
  await expect(text.getByText('"2014" is in none of your facts. Please check it', { exact: true })).toBeVisible()
  await text.getByRole('textbox', { name: `Paragraph ${paragraphs.findIndex(one => one.text.includes('2021')) + 1}`, exact: true }).hover()
  await expect(text.getByText('Von 2021 bis 2026 habe ich als Softwareentwicklerin')).toBeVisible() // to compare the two
  await expect(text.getByRole('button', { name: 'Typed by you' })).toHaveCount(2)
})

test('a wrong year gets a wave and a reason, and "Undo" makes everything as before', async ({ page, request }) => {
  const { run_id, paragraphs } = await writeLetter(request)
  const at = paragraphs.findIndex(one => one.text.includes('2021'))
  await page.goto(`/letters/${run_id}`)
  const field = page.getByRole('textbox', { name: `Paragraph ${at + 1}` })
  const picture = page.getByRole('button', { name: 'Page 1, make it bigger' }).locator('img')
  const before = await picture.getAttribute('src')
  await field.fill(paragraphs[at]!.text.replace('2021', '2014'))
  await expect(page.locator('.pencil-wave')).toHaveText('2014') // by itself, after 1.5 seconds
  await expect(page.getByText('"2014" is in none of your facts. Please check it')).toBeVisible()
  await expect(picture).not.toHaveAttribute('src', before!) // the finished page is new too
  await page.getByRole('button', { name: 'Undo my last change' }).click()
  await expect(field).toHaveValue(paragraphs[at]!.text)
  await expect(page.locator('.pencil-wave')).toHaveCount(0)
  await expect(page.getByText('no problems found')).toBeVisible()
  await expect(page.getByText('Typed by you')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Muster Praxissoftware GmbH' }).first()).toBeVisible()
})

test('with the same letter in two windows, the second one shows the text of the first', async ({ page, context, request }) => {
  const { run_id } = await writeLetter(request)
  const other = await context.newPage()
  for (const one of [page, other]) await one.goto(`/letters/${run_id}`)
  const last = (one: typeof page) => one.getByRole('textbox', { name: /^Paragraph/ }).last()
  await last(other).fill('Aus dem zweiten Fenster')
  await last(page).fill('Viele Grüße')
  await last(page).blur()
  await last(other).blur()
  await expect(other.getByText('This is not saved', { exact: true })).toBeVisible()
  await expect(other.getByText('Aus dem zweiten Fenster', { exact: true })).toBeVisible()
  await expect(last(other)).toHaveValue('Viele Grüße')
  await other.waitForTimeout(5500) // other messages go after five seconds
  await expect(other.getByText('Aus dem zweiten Fenster', { exact: true })).toBeVisible()
})

test('if the server gives no answer, my text stays in its field, and "Try again" saves it', async ({ page, request }) => {
  const { run_id } = await writeLetter(request)
  await page.goto(`/letters/${run_id}`)
  const last = page.getByRole('textbox', { name: /^Paragraph/ }).last()
  await expect(last).toHaveValue('Mit freundlichen Grüßen')
  await page.route('**/api/letters/**', route => route.abort())
  await last.fill('Viele Grüße')
  await last.blur()
  await expect(page.getByText('Your change is not saved', { exact: true })).toBeVisible()
  await expect(last).toHaveValue('Viele Grüße')
  await page.unroute('**/api/letters/**')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('Your change is not saved', { exact: true })).toHaveCount(0)
  await expect.poll(async () => (await (await request.get(`/api/letters/${run_id}`)).json()).text).toMatch(/Viele Grüße$/)
})

test('my last words are in the PDF, and it opens', async ({ page, request }) => {
  const { run_id } = await writeLetter(request)
  await page.goto(`/letters/${run_id}`)
  const picture = page.getByRole('button', { name: 'Page 1, make it bigger' }).locator('img')
  const before = await picture.getAttribute('src')
  await page.getByRole('textbox', { name: /^Paragraph/ }).last().fill('Viele Grüße')
  await page.getByRole('button', { name: 'Approve and save as PDF' }).click() // at once, before anything is saved
  const link = page.getByRole('link', { name: 'Open PDF' })
  await expect(link).toBeVisible()
  await expect(picture).not.toHaveAttribute('src', before!) // now with the signature
  const saved: Letter = await (await request.get(`/api/letters/${run_id}`)).json()
  expect(saved.state.kind).toBe('exported')
  expect(saved.paragraphs.at(-1)!.text).toBe('Viele Grüße')
  expect((await request.get((await link.getAttribute('href'))!)).headers()['content-type']).toBe('application/pdf')
})

test('the new letter comes by itself, has my own sentence in it, and I can go back', async ({ page, request }) => {
  test.setTimeout(90_000)
  const { run_id, paragraphs } = await writeLetter(request)
  const at = paragraphs.findIndex(one => one.text.includes('2021'))
  await page.goto(`/letters/${run_id}`)
  const mine = page.getByRole('textbox', { name: `Paragraph ${at + 1}` })
  const text = paragraphs[at]!.text.replace('. ', '. Mein Gehaltswunsch ist 60.000 Euro. ')
  await mine.fill(text)
  await page.getByRole('textbox', { name: 'What should be different?' }).fill('kürzer')
  await page.getByRole('button', { name: 'Send back' }).click()
  await expect(page.getByText('The model is writing it.')).toBeVisible()
  await expect(mine).not.toBeEditable()
  const back = page.getByRole('button', { name: 'Back to the letter before' })
  await expect(back).toBeVisible({ timeout: 40_000 })
  await expect(page.getByRole('button', { name: 'Typed by you' }).first()).toBeVisible()
  const written: Letter = await (await request.get(`/api/letters/${run_id}`)).json()
  expect(written.text).toContain('Mein Gehaltswunsch ist 60.000 Euro.')
  expect(written.paragraphs.map(one => one.text)).not.toContain(text)

  await page.locator('main').getByRole('link', { name: 'Home' }).click()
  await page.getByRole('link', { name: 'Review letter' }).click()
  await back.click()
  await expect(mine).toHaveValue(text)
  const { facts } = (await (await request.get(`/api/letters/${run_id}`)).json() as Letter).paragraphs[at]!
  expect(facts).toEqual(expect.arrayContaining(paragraphs[at]!.facts))
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('"and 2 more" on Home leads to all jobs', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'and 2 more' }).tap()
    await expect(rows(page)).toHaveCount(6)
  })

  test('from an ad at the end of the list, I come back to the same place', async ({ page }) => {
    await page.goto('/jobs')
    await rows(page).last().scrollIntoViewIfNeeded()
    const scrolled = () => page.evaluate(() => Math.round(window.scrollY))
    const place = await scrolled()
    expect(place).toBeGreaterThan(0)
    await rows(page).last().tap()
    await expect(page.getByRole('article', { name: 'Senior Frontend Entwickler' })).toBeVisible()
    await page.getByRole('button', { name: 'All jobs' }).tap()
    await expect(rows(page)).toHaveCount(6)
    await expect.poll(scrolled).toBe(place)
  })

  test('a letter gets from "Found" to "Needs you"', async ({ page }) => {
    test.setTimeout(60_000)
    await page.goto('/')
    await expect(head(page, 'Found')).toHaveText(/6/)
    await page.getByRole('article').getByRole('button', { name: 'Write letter' }).tap()
    await expect(head(page, 'Being written')).toHaveText(/1/)
    await expect(head(page, 'Found')).toHaveText(/5/)
    await expect(head(page, 'Needs you')).toHaveText(/1/, { timeout: 40_000 })
    await head(page, 'Needs you').tap()
    await page.getByRole('link', { name: 'Review letter' }).tap()
    await page.getByRole('button', { name: 'Approve and save as PDF' }).tap()
    await expect(page.getByRole('link', { name: 'Open PDF' })).toBeVisible()
  })
})
