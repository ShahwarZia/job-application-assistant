import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { Station } from '../app/types'
import { answerJobs, answerLetters, job, letter, writing } from './answers'
import { head } from './board'
import { answerData, answerFacts, answerInterview, CAREER, draftOf, ERIKA, PROFILE, sentence, topic } from './data'
import { answerSetup } from './setup'

test.beforeEach(({ isMobile }) => test.skip(isMobile, 'on a phone the whole page scrolls, and there is no menu on the left'))

const many = <T>(count: number, make: (index: number) => T) => Array.from({ length: count }, (_, index) => make(index))
const SKILLS = many(120, index => `Skill ${index}`)
const JOB: Station = { kind: 'work', title: 'Entwicklerin', place: 'Beispiel GmbH', time: '', lines: [] }

/** Every page, with much more on it than fits into the window. */
async function answerAll(page: Page) {
  await answerSetup(page)
  await answerLetters(page, [
    letter('1', { kind: 'review' }, {
      paragraphs: many(40, index => ({ text: `Satz ${index}`, facts: [], problems: [] })), pages: 3,
      left_out: many(40, index => `Ein Satz, der fehlt: ${index}`),
    }),
    ...many(30, index => letter(`2${index}`, { kind: 'review' })),
    letter('3', writing()),
    ...many(30, index => letter(`4${index}`, { kind: 'queued', before: index + 1 })),
    ...many(30, index => letter(`5${index}`, { kind: 'exported' })),
  ])
  const jobs = await answerJobs(page, many(60, index => job(`9${index}`, { skill_hits: SKILLS.slice(0, 30) })))
  jobs.adText = `Titel\n${'Wir arbeiten mit Vue 3.\n'.repeat(80)}`
  await answerFacts(page, many(60, index => ({ id: `F${index}`, text: `Satz ${index}`, place: { kind: 'about_me', employer: '' } })), CAREER)
  await answerData(page, { profile: { ...PROFILE, skills: SKILLS }, career: CAREER })
  await page.route('**/api/contact', route => route.fulfill({ json: ERIKA }))
  await page.route('**/api/profile/cv', route => route.fulfill({ json: [{ text: 'Vue 3\n'.repeat(120), hidden: false }] }))
  await page.route('**/api/profile/draft', route => route.fulfill({ json: draftOf({ new: { skills: SKILLS }, career: { career: CAREER, new: many(40, () => JOB), gone: [], left_out: [] } }) }))
  await answerInterview(page, [
    topic('a', ['Who are you?'], { sentences: many(40, index => sentence(`Satz ${index}`, [1])) }),
    topic('b', many(20, index => `Question ${index}?`)),
    ...many(40, index => topic(`c${index}`, ['What do you like?'], { state: 'done' })),
  ])
}

/** Its parts scroll, but not the window. */
async function expectFits(page: Page) {
  const read = () => page.evaluate(() => ({
    tooHigh: document.documentElement.scrollHeight - innerHeight,
    scrolls: [...document.querySelectorAll('main *')].some(part => getComputedStyle(part).overflowY === 'auto' && part.scrollHeight > part.clientHeight + 200),
  }))
  await expect.poll(read).toEqual({ tooHigh: 0, scrolls: true })
}

test('however much is on a page, the window itself doesn\'t scroll', async ({ page }) => {
  await answerAll(page)
  await page.goto('/')
  for (const step of ['Found', 'Needs you']) {
    await head(page, step).click()
    await expect(head(page, step)).toHaveAttribute('aria-expanded', 'true')
    await expectFits(page)
  }
  for (const [path, seen] of [
    ['/jobs?job=90', page.getByText('Wir arbeiten mit Vue 3.').first()],
    ['/letters/1', page.getByText('Ein Satz, der fehlt: 39', { exact: true })],
    ['/data', page.getByText('Skill 119')],
    ['/data/interview?topic=a', page.getByText('You have said:').or(page.getByText('From your CV')).last()],
    ['/data/interview?topic=b', page.getByText('Question 19?')],
  ] as const) {
    await page.goto(path)
    await expect(seen).toBeVisible()
    await expectFits(page)
  }
  await page.goto('/data/cv')
  await page.locator('input[type=file]').setInputFiles({ name: 'cv.md', mimeType: 'text/markdown', buffer: Buffer.from('Vue 3') })
  await expect(page.getByRole('document', { name: 'Text of your CV' })).toBeVisible()
  await expectFits(page)
  await page.getByRole('button', { name: 'Send this text to the AI' }).click()
  await expect(page.getByRole('heading', { name: 'What the AI has found' })).toBeVisible()
  await expectFits(page)
})

test('the mouse wheel scrolls on while the mouse is over a field', async ({ page }) => {
  await answerAll(page)
  for (const [path, name] of [['/data/interview?topic=b', 'Question 1?'], ['/letters/1', 'Paragraph 3']] as const) {
    await page.goto(path)
    const field = page.getByRole('textbox', { name, exact: true })
    await field.hover()
    const before = (await field.boundingBox())!.y
    await page.mouse.wheel(0, 100)
    await expect.poll(async () => (await field.boundingBox())!.y).toBe(before - 100)
  }
})

test('no page has the shade of the menu', async ({ page }) => {
  await answerAll(page)
  /** The shades along the right edge of the menu, from the top to the bottom. */
  const shades = () => page.evaluate(() => {
    const shadeOf = (part: Element | null): string => {
      const shade = part ? getComputedStyle(part).backgroundColor : ''
      return part && shade === 'rgba(0, 0, 0, 0)' ? shadeOf(part.parentElement) : shade
    }
    const menu = [...document.querySelectorAll('nav')].find(nav => nav.checkVisibility())!
    const { right } = menu.getBoundingClientRect()
    return { menu: shadeOf(menu), page: [2, innerHeight / 2, innerHeight - 2].map(y => shadeOf(document.elementFromPoint(right + 2, y))) }
  })
  for (const path of ['/', '/jobs', '/letters', '/letters/1', '/letters/gone', '/data', '/data/cv', '/data/contact', '/data/facts', '/data/interview']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Starting ...')
    const { menu, page: shown } = await shades()
    expect(shown, path).not.toContain(menu)
  }

  await answerInterview(page, [])
  await page.goto('/data/interview')
  await expect(page.getByRole('button', { name: 'Prepare my questions' })).toBeVisible()
  let now = await shades()
  expect(now.page).not.toContain(now.menu)
  await answerSetup(page, { profile: 'missing', me: 'missing' })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Three steps, then your first jobs' })).toBeVisible()
  now = await shades()
  expect(now.page).not.toContain(now.menu)
})
