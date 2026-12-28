import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { answerJobs, answerLetters, job, letter, writing } from './answers'

const jobs = (count: number) => Array.from({ length: count }, (_, index) => job(`${index + 1}`))
const column = (page: Page, name: string) => page.getByRole('region', { name })
const head = (page: Page, name: string) => column(page, name).getByRole('heading', { level: 2 }).getByRole('button')
/** The cards from the front to the back. */
const cards = (page: Page) => column(page, 'Found').locator('li:has(> article) h3, li > button[lang=de]')

test('the demo shows the found jobs, with my skills in the ad', async ({ page }) => {
  await page.goto('/')
  await expect(head(page, 'Found')).toHaveAttribute('aria-expanded', 'true')
  const card = page.getByRole('article', { name: 'Frontend Entwickler Vue und TypeScript' })
  await expect(card).toContainText('Beispiel Kliniksoftware GmbH, 4 of your skills')
  await expect(card.getByRole('list', { name: 'Your skills in this ad' }).getByRole('listitem')).toHaveText(['Vue 3', 'TypeScript', 'Node.js', 'Playwright'])
  await expect(card.getByRole('heading', { name: 'Ihre Aufgaben' })).toBeVisible()
  await expect(card.locator('.pencil-line').first()).toHaveText('Vue 3')
  // The one that asks for better English is the last one, so it is on top.
  await expect(cards(page).last()).toHaveText('Senior Frontend Entwickler')
})

test('the cards are a ring and never change their order', async ({ page }) => {
  await answerLetters(page, [])
  await answerJobs(page, jobs(4))
  await page.goto('/')
  await expect(cards(page)).toHaveText(['Job 1', 'Job 2', 'Job 3', 'Job 4'])
  await cards(page).nth(2).click()
  await expect(cards(page)).toHaveText(['Job 3', 'Job 4', 'Job 1', 'Job 2'])
  await cards(page).last().click() // back to the one before
  await expect(cards(page)).toHaveText(['Job 2', 'Job 3', 'Job 4', 'Job 1'])
})

test('of many jobs, only the next ones and the one before are there', async ({ page, isMobile }) => {
  await answerLetters(page, [])
  await answerJobs(page, jobs(37))
  await page.goto('/')
  await expect(cards(page)).toHaveText(isMobile ? ['Job 1', 'Job 2', 'Job 3', 'Job 37'] : ['Job 1', 'Job 2', 'Job 3', 'Job 4', 'Job 5', 'Job 37'])
  await expect(page.getByText(isMobile ? 'and 33 more' : 'and 31 more')).toBeVisible()
})

test('the cards slide to their place, but not if the system asks for less motion', async ({ page }) => {
  await answerLetters(page, [])
  await answerJobs(page, jobs(4))
  /** Whether a card slides right after the click. */
  const slides = () => page.evaluate(async () => {
    document.querySelector<HTMLElement>('li > button[lang=de]')!.click()
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
    return document.getAnimations().some(one => one instanceof CSSTransition && one.transitionProperty === 'transform')
  })
  await page.goto('/')
  await expect(cards(page)).toHaveCount(4)
  expect(await slides()).toBe(true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await expect(cards(page)).toHaveCount(4)
  expect(await slides()).toBe(false)
  await expect(cards(page).first()).toHaveText('Job 2')
})

test('ten skills are on the card, and a click shows the rest', async ({ page }) => {
  await answerLetters(page, [])
  await answerJobs(page, [job('1', { skill_hits: Array.from({ length: 13 }, (_, index) => `Skill ${index + 1}`) })])
  await page.goto('/')
  const skills = page.getByRole('list', { name: 'Your skills in this ad' }).getByRole('listitem')
  await expect(skills).toHaveCount(11)
  await expect(skills.last()).toHaveText('+3')
  await page.getByRole('button', { name: 'Show 3 more of your skills' }).click()
  await expect(skills).toHaveCount(13)
  await expect(skills.last()).toHaveText('Skill 13')
})

test('the first search runs by itself, and an answer without jobs says so', async ({ page }) => {
  await answerLetters(page, [])
  const server = await answerJobs(page, jobs(2), null)
  let goOn = () => {}
  const wait = new Promise<void>((resolve) => { goOn = resolve })
  await page.route('**/api/jobs/search', async (route) => { await wait; await route.fallback() })
  await page.goto('/')
  await expect(page.getByText('The app searches for jobs that fit your profile.')).toBeVisible()
  goOn()
  await expect(cards(page)).toHaveCount(2)
  expect(server.searches).toBe(1)

  server.jobs = []
  await page.reload()
  await expect(page.getByText('No more jobs here.')).toBeVisible()
  expect(server.searches).toBe(1)
})

test('if the job board gives no answer, "Try again" searches again', async ({ page }) => {
  await answerLetters(page, [])
  const server = await answerJobs(page, jobs(2), null)
  server.isDown = true
  await page.goto('/')
  await expect(page.getByText('The job board gave no usable answer.')).toBeVisible()
  server.isDown = false
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(cards(page)).toHaveCount(2)
})

test('jobs that are older than 12 hours are searched again', async ({ page }) => {
  await answerLetters(page, [])
  const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString()
  const server = await answerJobs(page, jobs(2), hoursAgo(11))
  await page.goto('/')
  await expect(cards(page)).toHaveCount(2)
  expect(server.searches).toBe(0)
  server.searchedAt = hoursAgo(13)
  await page.reload()
  await expect.poll(() => server.searches).toBe(1)
  await expect(cards(page)).toHaveCount(2)
})

test('the column that needs you is wide first, and after that only a click changes it', async ({ page }) => {
  await page.clock.install()
  await answerJobs(page, jobs(3))
  const server = await answerLetters(page, [letter('1', writing())])
  await page.goto('/')
  await expect(head(page, 'Found')).toHaveAttribute('aria-expanded', 'true') // nothing needs you

  server.letters = [letter('1', { kind: 'review' })]
  await expect.poll(async () => {
    await page.clock.fastForward(2000)
    return head(page, 'Needs you').textContent()
  }).toContain('your turn')
  await expect(head(page, 'Found')).toHaveAttribute('aria-expanded', 'true')

  await head(page, 'Approved').click()
  await expect(head(page, 'Approved')).toHaveAttribute('aria-expanded', 'true')
  await expect(head(page, 'Found')).toHaveAttribute('aria-expanded', 'false')
  await expect(column(page, 'Found').getByRole('img', { name: 'The job ad' })).toBeVisible()

  await page.reload()
  await expect(head(page, 'Needs you')).toHaveAttribute('aria-expanded', 'true')
})

test('the job in front is still the same one after a look into another column', async ({ page }) => {
  await answerLetters(page, [])
  await answerJobs(page, jobs(4))
  await page.goto('/')
  await cards(page).nth(1).click()
  await head(page, 'Approved').click()
  await expect(column(page, 'Found').getByRole('heading', { level: 3 })).toHaveText('Job 2')
  await head(page, 'Found').click()
  await expect(cards(page).first()).toHaveText('Job 2')
})

test('the columns and the cards work with the keyboard', async ({ page }) => {
  await answerLetters(page, [])
  await answerJobs(page, jobs(3))
  await page.goto('/')
  await cards(page).nth(1).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('article', { name: 'Job 2' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(cards(page).nth(1)).toBeFocused() // the next card, and not the start of the page
  await head(page, 'Approved').focus()
  await page.keyboard.press('Enter')
  await expect(head(page, 'Approved')).toHaveAttribute('aria-expanded', 'true')
})

test('in the smallest window with four columns, nothing is cut off', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone has no four columns')
  await answerLetters(page, [])
  await answerJobs(page, [job('1', { short_title: 'Dokumentenverarbeitungssystementwickler' })])
  await page.setViewportSize({ width: 1136, height: 700 })
  await page.goto('/')
  await head(page, 'Approved').click()
  const title = column(page, 'Found').getByRole('heading', { level: 3 })
  await expect(title).toBeVisible()
  expect(await title.evaluate(one => one.scrollWidth <= one.clientWidth)).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1136)
  // The four columns end where the window ends. Their width changes for a moment.
  await expect.poll(async () => { const box = await column(page, 'Approved').boundingBox(); return box!.x + box!.width }).toBeCloseTo(1136, 0)
})

test('the page asks no other server than ours', async ({ page, baseURL }) => {
  const others: string[] = []
  page.on('request', (request) => { if (!request.url().startsWith(baseURL!) && !/^(data|blob):/.test(request.url())) others.push(request.url()) })
  await page.goto('/')
  await expect(page.getByRole('article')).toBeVisible()
  await head(page, 'Approved').click()
  await expect(column(page, 'Found').getByRole('img', { name: 'The job ad' })).toBeVisible()
  expect(others).toEqual([])
})
