import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { answerJobs, job } from './answers'
import { answerData, answerFacts, answerInterview, CAREER, drag, draftOf, ERIKA, PROFILE, topic } from './data'
import { answerSetup } from './setup'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const words = (page: Page, what: string) => page.getByRole('list', { name: `Your ${what}s in order` }).getByRole('listitem')
const SEARCH = { search_terms: PROFILE.search_terms, where: 'Berlin', radius_km: 25, is_own: false }

/** My data with a last search from my profile. */
async function openData(page: Page, profile = PROFILE) {
  await answerSetup(page)
  const jobs = await answerJobs(page, [job('1', { skill_hits: ['Vue 3', 'TypeScript', 'Git'] })])
  jobs.search = SEARCH
  const data = await answerData(page, { profile, career: CAREER })
  await page.route('**/api/contact', route => route.fulfill({ json: ERIKA }))
  await page.goto('/data')
  await expect(words(page, 'skill').first()).toBeVisible()
  return { data, jobs }
}

test('the arrow keys move a skill, and nothing is saved before "Save"', async ({ page }) => {
  const { data } = await openData(page)
  await expect(button(page, 'Save')).toHaveCount(0)
  await words(page, 'skill').last().focus()
  await page.keyboard.press('ArrowLeft')
  await expect(words(page, 'skill').nth(7)).toBeFocused()
  await expect(words(page, 'skill').nth(7)).toHaveText('Git')
  await page.keyboard.press('ArrowRight')
  await expect(button(page, 'Save')).toHaveCount(0) // everything is as before
  await page.keyboard.press('ArrowRight') // the last place stays the last place
  await page.keyboard.press('ArrowLeft')
  await page.getByRole('button', { name: 'Remove HTML' }).click()
  expect(data.profile).toEqual(PROFILE)
  await button(page, 'Save').click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await expect(button(page, 'Save')).toHaveCount(0)
  expect(data.profile).toEqual({ ...PROFILE, skills: ['Vue 3', 'TypeScript', 'CSS', 'Node.js', 'PostgreSQL', 'Playwright', 'Git', 'Python'] })
  await expect(page.getByRole('button', { name: 'Search again' })).toHaveCount(0)
})

test('the job titles have the same list with their own limit', async ({ page }) => {
  const { data } = await openData(page, { ...PROFILE, search_terms: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9'] })
  await expect(page.getByText('The app searches for the first four')).toBeVisible()
  const field = page.getByLabel('Another job title')
  await field.fill('a1') // is there already
  await field.press('Enter')
  await expect(words(page, 'job title')).toHaveCount(9)
  await field.fill('B')
  await field.press('Enter')
  await expect(page.getByRole('alert')).toHaveText('Each job title needs at least two letters.')
  await expect(field).toBeDisabled()
  await expect(field).toHaveAttribute('placeholder', '10 are the most')
  await page.getByRole('button', { name: 'Remove B', exact: true }).click()
  await words(page, 'job title').nth(1).focus()
  await page.keyboard.press('ArrowLeft')
  await button(page, 'Save').click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  expect(data.profile!.search_terms).toEqual(['A2', 'A1', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9'])
})

test('a word that I have typed but not added is saved too', async ({ page }) => {
  const { data } = await openData(page)
  await page.getByLabel('Another skill').fill('Rust')
  await page.getByLabel('City').click()
  await expect(words(page, 'skill').last()).toHaveText('Rust')
  await button(page, 'Save').click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  expect(data.profile!.skills).toEqual([...PROFILE.skills, 'Rust'])
})

test('the bar with "Save" never covers the field that I type in', async ({ page }) => {
  await openData(page)
  for (const field of ['City', 'Englisch']) {
    // At the lower edge of the window, where the bar comes.
    await page.getByLabel(field).evaluate(input => input.scrollIntoView({ block: 'end' }))
    await page.getByLabel(field).focus()
    await page.keyboard.type('x')
    const input = (await page.getByLabel(field).boundingBox())!
    await expect.poll(async () => (await page.getByLabel(field).boundingBox())!.y + input.height).toBeLessThanOrEqual((await button(page, 'Save').boundingBox())!.y)
    await button(page, 'Undo all changes').click()
  }
})

test('without a city I can\'t save, and "Undo all changes" brings it back', async ({ page }) => {
  await openData(page)
  await page.getByLabel('City').fill('')
  await expect(page.getByRole('alert')).toHaveText('The search needs a city.')
  await expect(button(page, 'Save')).toBeDisabled()
  await button(page, 'Undo all changes').click()
  await expect(page.getByLabel('City')).toHaveValue('Berlin')
  await expect(button(page, 'Undo all changes')).toHaveCount(0)
})

test('after another city, a message offers a new search, and it searches with my profile', async ({ page }) => {
  const { jobs } = await openData(page)
  await page.getByLabel('City').fill('Kiel')
  await button(page, 'Save').click()
  await expect(page.getByText('The jobs are still from the old search.', { exact: true })).toBeVisible()
  expect(jobs.searches).toBe(0)
  await page.getByRole('button', { name: 'Search again' }).click()
  await expect(page.getByRole('heading', { name: 'Jobs', level: 1 })).toBeVisible()
  await expect.poll(() => jobs.sent).toEqual([{}])
})

test('after a search with my own words, only a new skill or level offers a new search, with the same words', async ({ page }) => {
  const { jobs } = await openData(page)
  jobs.search = { search_terms: ['Rust'], where: 'Kiel', radius_km: 10, is_own: true }
  await page.reload()
  await page.getByLabel('City').fill('Hamburg')
  await button(page, 'Save').click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Search again' })).toHaveCount(0)
  await page.getByLabel('Englisch').fill('C1')
  await button(page, 'Save').click()
  await page.getByRole('button', { name: 'Search again' }).click()
  await expect.poll(() => jobs.sent).toEqual([{ search_terms: ['Rust'], where: 'Kiel', radius_km: 10 }])
})

test('my changes stay while I look at another page, and what another window has saved stays too', async ({ page }) => {
  const { data } = await openData(page)
  await page.getByLabel('City').fill('Kiel')
  await page.getByRole('link', { name: 'Letters' }).click()
  await expect(page.getByRole('heading', { name: 'Letters', level: 1 })).toBeVisible()
  data.profile = { ...PROFILE, radius_km: 50, roles: [] }
  await page.getByRole('link', { name: 'My data' }).click()
  await expect(page.getByLabel('City')).toHaveValue('Kiel')
  data.profile = { ...data.profile, skills: ['Git'] }
  await button(page, 'Save').click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  expect(data.profile).toEqual({ ...PROFILE, radius_km: 50, roles: [], skills: ['Git'], city: 'Kiel' })
  await expect(words(page, 'skill')).toHaveText(['Git'])
})

test('if it can\'t be saved, the reason is there and my changes stay', async ({ page }) => {
  const { data } = await openData(page)
  data.fails = 'profile'
  await page.getByLabel('City').fill('Kiel')
  await button(page, 'Save').click()
  await expect(page.getByRole('alert')).toHaveText('Your profile can\'t be saved, the terminal says why.')
  await expect(page.getByLabel('City')).toHaveValue('Kiel')
  await expect(button(page, 'Save')).toBeEnabled()
})

test('the CV page says before "Save" that my changes on My data go, and they never overwrite the new CV', async ({ page }) => {
  const { data } = await openData(page)
  await page.route('**/api/profile/cv', route => route.fulfill({ json: [{ text: 'Rust', hidden: false }] }))
  await page.route('**/api/profile/draft', route => route.fulfill({ json: draftOf({ new: { skills: ['Rust'] } }) }))
  await page.getByRole('link', { name: 'Read a new CV' }).click()
  await page.locator('input[type=file]').setInputFiles({ name: 'cv.md', mimeType: 'text/markdown', buffer: Buffer.from('Rust') })
  await button(page, 'Send this text to the AI').click()
  await expect(button(page, 'Save')).toBeVisible()
  const note = page.getByText('You have changes on My data that are not saved. If you save here, they are gone.')
  await expect(note).toHaveCount(0)
  await page.getByRole('link', { name: 'My data' }).first().click()
  await page.getByLabel('City').fill('Kiel')
  await page.getByRole('link', { name: 'Go on with your CV' }).click()
  await expect(note).toBeVisible()
  await button(page, 'Save').click()
  await expect(page.getByText('Only a new search compares the jobs with your new skills and languages.', { exact: true })).toBeVisible()
  await expect(page.getByLabel('City')).toHaveValue('Berlin')
  await expect(button(page, 'Undo all changes')).toHaveCount(0)
  expect(data.profile).toEqual({ ...PROFILE, skills: [...PROFILE.skills, 'Rust'] })
})

test('without any file, the page leads to the contact and the CV', async ({ page }) => {
  await answerSetup(page, { contact: 'missing', profile: 'missing', me: 'missing' })
  await page.goto('/data')
  await expect(page.getByRole('link', { name: 'Add', exact: true })).toHaveAttribute('href', '/data/contact')
  await expect(page.getByRole('link', { name: 'Read your CV' })).toHaveAttribute('href', '/data/cv')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByRole('list', { name: 'Your skills in order' })).toHaveCount(0)
})

test('My data says how many facts and open topics I have, and leads to both', async ({ page }) => {
  const my = await answerFacts(page, [{ id: 'F1', text: 'Ich lerne gern.', place: { kind: 'about_me', employer: '' } }], CAREER)
  const interview = await answerInterview(page, [topic('a', ['Who are you?']), topic('b', ['Who uses it?'], { state: 'skipped' })])
  await openData(page)
  const facts = page.getByRole('region', { name: 'Your facts' })
  await expect(facts).toContainText('1 fact. A letter says only what stands there. The interview has 1 open topic.')
  await expect(facts.getByRole('link', { name: 'Go on with the interview' })).toHaveAttribute('href', '/data/interview')
  await expect(facts.getByRole('link', { name: 'Change facts' })).toHaveAttribute('href', '/data/facts')
  my.facts = []
  interview.topics = []
  await page.reload()
  await expect(facts.getByRole('link', { name: 'Start the interview' })).toBeVisible()
  await expect(facts.getByRole('link', { name: 'Write a fact' })).toBeVisible()
})

test('if my facts can\'t be read, My data gives the reason and no number', async ({ page }) => {
  await answerInterview(page, [])
  await page.route('**/api/facts', route => route.fulfill({ status: 409, json: { detail: 'your me.toml is broken, the terminal says why' } }))
  await openData(page)
  const facts = page.getByRole('region', { name: 'Your facts' })
  await expect(facts.getByRole('alert')).toHaveText('Your me.toml is broken, the terminal says why.')
  await expect(facts.getByRole('link', { name: /fact/ })).toHaveCount(0)
})

test('with a mouse, I drag a skill to the front', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone has none')
  await openData(page)
  await drag(page, words(page, 'skill').last(), words(page, 'skill').first())
  await expect(words(page, 'skill')).toHaveText(['Git', ...PROFILE.skills.slice(0, -1)])
  await expect(button(page, 'Save')).toBeVisible()
})

test('on a phone, a short hold starts to drag, and a swipe only scrolls', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a desktop has a mouse')
  await openData(page)
  const client = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const boxOf = async (place: number) => (await words(page, 'skill').nth(place).boundingBox())!
  /** From the third skill to the first one. */
  const pull = async (hold: number) => {
    const [from, to] = [await boxOf(2), await boxOf(0)]
    await touch('touchStart', from.x + 15, from.y + 20)
    await page.waitForTimeout(hold) // the browser counts it, so the clock of the test can't help
    for (let step = 1; step <= 8; step++) await touch('touchMove', from.x + 15 + (to.x + 5 - from.x - 15) * step / 8, from.y + 20)
    await page.waitForTimeout(300) // the skills make room
    await touch('touchEnd')
  }
  await pull(0)
  await expect(words(page, 'skill')).toHaveText(PROFILE.skills)
  await pull(400) // also right after a swipe
  await expect(words(page, 'skill')).toHaveText(['HTML', 'Vue 3', 'TypeScript', ...PROFILE.skills.slice(3)])

  const { x, y } = await boxOf(6)
  await touch('touchStart', x + 20, y + 20)
  for (let step = 1; step <= 10; step++) await touch('touchMove', x + 20, y + 20 - 20 * step)
  await touch('touchEnd')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100)
  await expect(words(page, 'skill')).toHaveText(['HTML', 'Vue 3', 'TypeScript', ...PROFILE.skills.slice(3)])
  await expect(button(page, 'Save')).toBeInViewport({ ratio: 1 }) // above the menu
})

test.describe('on an iPad, which says that it is a Mac', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15', hasTouch: true })

  test('the browser never drags a skill itself', async ({ page }) => {
    await openData(page)
    const client = await page.context().newCDPSession(page)
    const { x, y } = (await words(page, 'skill').first().boundingBox())!
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x + 15, y: y + 20 }] })
    await expect(words(page, 'skill').first()).toHaveClass(/sortable-chosen/) // the hold has started it
    await expect(words(page, 'skill').first()).not.toHaveAttribute('draggable', 'true')
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  })
})
