import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { answerJobs, answerLetters, job, letter, writing } from './answers'
import { cards, head } from './board'
import { answerSetup } from './setup'

const rows = (page: Page) => page.getByRole('list', { name: 'Jobs', exact: true }).locator('> li')
const row = (page: Page, name: string) => rows(page).filter({ has: page.getByRole('link', { name, exact: true }) })
const ad = (page: Page, name: string) => page.getByRole('article', { name, exact: true })
const tab = (page: Page, name: string) => page.getByRole('group', { name: 'Which jobs' }).getByRole('button', { name, exact: true })
const form = (page: Page) => page.getByRole('form', { name: 'Search' })
const words = (page: Page) => form(page).getByLabel('Words or job titles, up to 4')
const jobs = (count: number) => Array.from({ length: count }, (_, index) => job(`${index + 1}`))
const gap = [{ language: 'English', required_level: 'C2', optional: false, verdict: 'gap' }] as const

test.beforeEach(async ({ page }) => { await answerSetup(page) })

test('the list has the same jobs in the same order as Home, and also those with a letter', async ({ page }) => {
  await answerJobs(page, [job('1', { languages: [...gap] }), job('2'), job('3', { is_hidden: true }), job('4'), job('5')])
  await answerLetters(page, [letter('4', { kind: 'exported' })])
  await page.goto('/')
  await head(page, 'Found').click()
  await expect(cards(page)).toHaveText(['Job 2', 'Job 5', 'Job 1'])
  await page.goto('/jobs')
  await expect(tab(page, '4 jobs')).toBeVisible()
  await expect(rows(page).getByRole('link')).toHaveText(['Job 2', 'Job 4', 'Job 5', 'Job 1'])
})

test('a row names my skills in one line, the language gap and the step of the letter', async ({ page }) => {
  const long = 'Barrierefreiheit in Webanwendungen'
  await answerJobs(page, [
    job('1', { skill_hits: [long, `${long} 2`, `${long} 3`, `${long} 4`, 'Vue 3', 'CSS'] }),
    job('2', { skill_hits: [] }), job('3'), job('4', { languages: [...gap] }),
  ])
  await answerLetters(page, [letter('2', writing()), letter('3', { kind: 'failed', failed_step: 'draft', reason: null }), letter('4', { kind: 'exported' })])
  await page.goto('/jobs')
  const skills = row(page, 'Job 1').getByRole('list').getByRole('listitem')
  await expect(skills).toHaveCount(5)
  await expect(skills.last()).toHaveText('+2 more')
  const tops = await skills.evaluateAll(all => all.map(one => Math.round(one.getBoundingClientRect().top)))
  expect(new Set(tops).size).toBe(1)
  await expect(row(page, 'Job 2')).toContainText('none of your skills')
  await expect(row(page, 'Job 2')).toContainText('Being written')
  await expect(row(page, 'Job 3')).toContainText('Needs you')
  await expect(row(page, 'Job 4')).toContainText('Approved')
  await expect(row(page, 'Job 4')).toContainText('asks for English C2')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width)
})

test('a click anywhere on a row opens the ad, and it is still open after a reload', async ({ page, isMobile }) => {
  await answerJobs(page, jobs(3))
  await answerLetters(page, [])
  await page.goto('/jobs')
  const box = (await row(page, 'Job 2').boundingBox())!
  await page.mouse.click(box.x + box.width - 5, box.y + box.height - 5)
  await expect(page).toHaveURL('/jobs?job=2')
  await expect(ad(page, 'Job 2')).toBeVisible()
  await page.reload()
  await expect(ad(page, 'Job 2')).toBeVisible()
  if (isMobile) return expect(rows(page).first()).toBeHidden()
  await expect(row(page, 'Job 2').getByRole('link')).toHaveAttribute('aria-current', 'true')
  await expect(rows(page).locator('[aria-current]')).toHaveCount(1) // the router would mark all of them
})

test('on a desktop, the best job without a letter is open at first', async ({ page, isMobile }) => {
  await answerJobs(page, jobs(3))
  await answerLetters(page, [letter('1', { kind: 'review' })])
  await page.goto('/jobs')
  await expect(rows(page)).toHaveCount(3)
  if (isMobile) await expect(page.getByRole('article')).toHaveCount(0)
  else await expect(ad(page, 'Job 2')).toBeVisible()
})

test('the card has the button for each step of the letter', async ({ page }) => {
  await answerJobs(page, jobs(5))
  await answerLetters(page, [
    letter('2', writing()), letter('3', { kind: 'review' }),
    letter('4', { kind: 'failed', failed_step: 'draft', reason: 'HTTP 503' }), letter('5', { kind: 'exported' }),
  ])
  const show = async (ref: string) => {
    await page.goto(`/jobs?job=${ref}`)
    await expect(ad(page, `Job ${ref}`)).toBeVisible()
    return ad(page, `Job ${ref}`)
  }
  let card = await show('1')
  await expect(card.getByRole('button', { name: 'Not for me' })).toBeVisible()
  await expect(card.getByRole('button', { name: 'Write letter' })).toBeVisible()
  card = await show('2')
  await expect(card).toContainText('The model is writing it.')
  await expect(card.getByRole('button')).toHaveCount(0)
  await expect((await show('3')).getByRole('link', { name: 'Review letter' })).toHaveAttribute('href', '/letters/3')
  await expect((await show('5')).getByRole('link', { name: 'Open letter' })).toHaveAttribute('href', '/letters/5')
  card = await show('4')
  await expect(card).toContainText('No model gave an answer: HTTP 503')
  await card.getByRole('button', { name: 'Try again' }).click()
  await expect(card).toContainText('Waits for 1 letter before it.')
})

test('the new jobs have a tab of their own, but only if there are any', async ({ page }) => {
  const server = await answerJobs(page, [job('1'), job('2', { is_new: true }), job('3')])
  await answerLetters(page, [])
  await page.goto('/jobs')
  await expect(row(page, 'Job 2')).toContainText('New')
  await tab(page, '1 new').click()
  await expect(rows(page).getByRole('link')).toHaveText(['Job 2'])
  server.jobs = jobs(3) // a day later
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(rows(page)).toHaveCount(3)
  await expect(tab(page, '3 jobs')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('group', { name: 'Which jobs' }).getByRole('button')).toHaveCount(1)
})

test('without an answer of the job board, the page says so, and "Search again" repeats it', async ({ page }) => {
  const server = await answerJobs(page, jobs(2), null)
  await answerLetters(page, [])
  server.isDown = true
  await page.goto('/jobs')
  await expect(page.getByText('The job board gave no usable answer.')).toBeVisible()
  server.isDown = false
  await page.getByRole('button', { name: 'Search again' }).click()
  await expect(rows(page)).toHaveCount(2)
})

test('the list and the ad work with the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone has no Tab key')
  await answerJobs(page, jobs(3))
  await answerLetters(page, [])
  await page.goto('/jobs')
  await row(page, 'Job 1').getByRole('link').focus()
  await page.keyboard.press('Tab')
  await expect(row(page, 'Job 2').getByRole('link')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(ad(page, 'Job 2')).toBeVisible()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(ad(page, 'Job 2').getByRole('link', { name: 'Open on arbeitsagentur.de' })).toBeFocused()
})

const own = { search_terms: ['Vue', 'Python'], where: 'Kiel', radius_km: 50, is_own: true }

test('the line names the search, and its fields open in the same place', async ({ page }) => {
  await page.clock.setFixedTime('2026-12-27T07:24:00Z')
  const server = await answerJobs(page, jobs(2), '2026-12-26T22:30:00Z')
  server.search = own
  await answerLetters(page, [])
  await page.goto('/jobs')
  await expect(page.getByText('Vue or Python within 50 km of Kiel')).toBeVisible()
  await expect(page.getByText(/^Searched yesterday at \d\d:30\.$/)).toBeVisible()
  await page.getByRole('button', { name: 'Change' }).click()
  await expect(form(page).getByLabel('Place')).toHaveValue('Kiel')
  await expect(form(page)).toContainText('within 50 km')
  await expect(form(page).getByRole('button', { name: 'Search with my profile' })).toBeVisible()
  await form(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(form(page)).toHaveCount(0)
  expect(server.searches).toBe(0)
})

test('while it searches, the line has my new words, and the old jobs are paler', async ({ page }) => {
  const server = await answerJobs(page, jobs(2))
  await answerLetters(page, [])
  let goOn = () => {}
  const wait = new Promise<void>((resolve) => { goOn = resolve })
  await page.route('**/api/jobs/search', async (route) => { await wait; await route.fallback() })
  await page.goto('/jobs')
  await page.getByRole('button', { name: 'Change' }).click()
  await form(page).getByLabel('Place').fill('Hamburg')
  await form(page).getByRole('button', { name: 'Search', exact: true }).click()
  await expect(page.getByText('Frontend Entwickler within 25 km of Hamburg')).toBeVisible()
  await expect(page.getByText('Searching the job board')).toBeVisible()
  await expect(tab(page, '2 jobs')).toHaveCount(0)
  await expect(page.getByRole('list', { name: 'Jobs', exact: true })).toHaveCSS('opacity', '0.55')
  goOn()
  await expect(tab(page, '2 jobs')).toBeVisible()
  await expect(page.getByText('Searching the job board')).toHaveCount(0)
  expect(server.sent).toEqual([{ search_terms: ['Frontend Entwickler'], where: 'Hamburg', radius_km: 25 }])
})

test('the word that I am still typing is searched too, also if it needs another line', async ({ page }) => {
  const server = await answerJobs(page, jobs(2))
  await answerLetters(page, [])
  await page.goto('/jobs')
  await page.getByRole('button', { name: 'Change' }).click()
  const long = 'Anwendungsentwickler Krankenhausinformationssysteme'
  await words(page).fill(long)
  // As a hand does it: the button must not move away between the two.
  const box = (await form(page).getByRole('button', { name: 'Search', exact: true }).boundingBox())!
  await page.mouse.move(box.x + 20, box.y + 5)
  await page.mouse.down()
  await page.waitForTimeout(100)
  await page.mouse.up()
  await expect.poll(() => server.sent).toEqual([{ search_terms: ['Frontend Entwickler', long], where: 'Berlin', radius_km: 25 }])
})

test('"Search" says what is missing, and searches nothing', async ({ page }) => {
  const server = await answerJobs(page, jobs(2))
  await answerLetters(page, [])
  await page.goto('/jobs')
  await page.getByRole('button', { name: 'Change' }).click()
  await words(page).press('Backspace')
  await words(page).press('Backspace')
  const search = form(page).getByRole('button', { name: 'Search', exact: true })
  await search.click()
  await expect(form(page).getByRole('alert')).toHaveText('The search needs at least one word.')
  await expect(words(page)).toBeFocused()
  await words(page).fill('Vue')
  await form(page).getByLabel('Place').fill('')
  await search.click()
  await expect(form(page).getByRole('alert')).toHaveText('The search needs a place.')
  await expect(form(page).getByLabel('Place')).toBeFocused()
  expect(server.searches).toBe(0)
})

test('an old search is repeated with my own words, but one of my profile sends nothing', async ({ page }) => {
  const old = new Date(Date.now() - 13 * 3_600_000).toISOString()
  const server = await answerJobs(page, jobs(2), old)
  await answerLetters(page, [])
  await page.goto('/')
  await expect.poll(() => server.sent).toEqual([{}])
  server.searchedAt = old
  server.search = own
  await page.reload()
  await expect.poll(() => server.sent).toEqual([{}, { search_terms: ['Vue', 'Python'], where: 'Kiel', radius_km: 50 }])
})

test('if the job board has more jobs than the app has read, the end of the list says so', async ({ page }) => {
  const server = await answerJobs(page, [job('1', { is_new: true }), job('2')])
  server.more = 212
  await answerLetters(page, [])
  await page.goto('/jobs')
  await expect(page.getByText('The job board has up to 212 more jobs for these words.')).toBeVisible()
  await tab(page, '1 new').click()
  await expect(page.getByText('The job board has up to')).toHaveCount(0)
})

test('after "Not for me" the next job opens, and "Undo" opens the job again', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone shows no ad beside the list')
  await answerJobs(page, jobs(4))
  await answerLetters(page, [])
  await page.goto('/jobs?job=3')
  const asked: string[] = []
  page.on('request', one => asked.push(new URL(one.url()).pathname))
  await ad(page, 'Job 3').getByRole('button', { name: 'Not for me' }).press('Enter')
  await expect(ad(page, 'Job 4')).toBeFocused()
  await expect(page).toHaveURL('/jobs?job=4')
  await expect(tab(page, '3 jobs')).toBeVisible()
  await expect(tab(page, '1 not for me')).toBeVisible()
  expect(asked).not.toContain('/api/jobs/1') // the best job has not opened in between
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(ad(page, 'Job 3')).toBeVisible()
  await expect(tab(page, '1 not for me')).toHaveCount(0)
})

test('jobs that are not for me have a tab, and its last job takes me back to the list', async ({ page, isMobile }) => {
  await answerJobs(page, [job('1'), job('2', { is_hidden: true }), job('3', { is_hidden: true })])
  await answerLetters(page, [])
  await page.goto('/jobs')
  await tab(page, '2 not for me').click()
  await expect(rows(page).getByRole('link')).toHaveText(['Job 2', 'Job 3'])
  if (isMobile) return
  await ad(page, 'Job 2').getByRole('button', { name: 'Put it back on the list' }).click()
  await ad(page, 'Job 3').getByRole('button', { name: 'Put it back on the list' }).click()
  await expect(tab(page, '3 jobs')).toHaveAttribute('aria-pressed', 'true')
  await expect(ad(page, 'Job 3').getByRole('button', { name: 'Write letter' })).toBeVisible()
  await ad(page, 'Job 3').getByRole('button', { name: 'Not for me' }).click()
  await expect(tab(page, '2 jobs')).toHaveAttribute('aria-pressed', 'true') // the closed tab doesn't open by itself
})

test('if a job can\'t be hidden, it stays open and a message says why', async ({ page }) => {
  const server = await answerJobs(page, jobs(3))
  await answerLetters(page, [])
  await page.goto('/jobs?job=2')
  await expect(ad(page, 'Job 2')).toBeVisible()
  server.isDown = true
  await ad(page, 'Job 2').getByRole('button', { name: 'Not for me' }).click()
  await expect(page.getByText('The job is still on your list', { exact: true })).toBeVisible()
  await expect(ad(page, 'Job 2')).toBeVisible()
  await expect(page).toHaveURL('/jobs?job=2')
})

test('if the switch hides all jobs, both pages say why there are none', async ({ page }) => {
  await answerJobs(page, [job('1', { languages: [...gap] }), job('2', { languages: [...gap] })])
  await answerLetters(page, [])
  await page.goto('/jobs')
  await page.getByRole('switch', { name: 'Hide 2 jobs that ask for better English' }).click()
  await expect(page.getByText('You hide 2 jobs that ask for better English.')).toBeVisible()
  await page.goto('/')
  await expect(page.getByText('No more jobs here. On the page Jobs, you hide 2 jobs that ask for better English.')).toBeVisible()
  await expect(cards(page)).toHaveCount(0)
})

test('a wave stands under the sentence that asks for better English, also over two lines', async ({ page }) => {
  const server = await answerJobs(page, [job('1', { languages: [...gap] })])
  server.adText = 'Der Titel\nWir arbeiten mit Vue 3. Sie sprechen verhandlungssicheres\nEnglisch in Wort und Schrift. Sie helfen gern.'
  server.sentence = 'Sie sprechen verhandlungssicheres Englisch in Wort und Schrift.'
  await answerLetters(page, [])
  await page.goto('/jobs?job=1')
  await expect(ad(page, 'Job 1').locator('.pencil-wave')).toHaveText(['Sie sprechen verhandlungssicheres', 'Englisch in Wort und Schrift.'])
  await expect(ad(page, 'Job 1').locator('.pencil-line')).toHaveText('Vue 3')
})

test.describe('on a phone', () => {
  const scrolled = (page: Page) => page.evaluate(() => Math.round(window.scrollY))
  /** Opens an ad from the end of the list. Answers with how far the list was scrolled. */
  async function openLate(page: Page, name: string) {
    await row(page, name).scrollIntoViewIfNeeded()
    const place = await scrolled(page)
    expect(place).toBeGreaterThan(500)
    await row(page, name).click()
    await expect(ad(page, name)).toBeFocused()
    await expect.poll(() => scrolled(page)).toBe(0)
    return place
  }

  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(!isMobile, 'a desktop shows the list and the ad side by side')
    await answerJobs(page, jobs(30))
    await answerLetters(page, [letter('1', { kind: 'exported' })])
    await page.goto('/jobs')
  })

  test('"All jobs" and the Back button lead to the same place in the list', async ({ page }) => {
    const place = await openLate(page, 'Job 25')
    await page.getByRole('button', { name: 'All jobs' }).click()
    await expect(row(page, 'Job 25').getByRole('link')).toBeFocused()
    await expect.poll(() => scrolled(page)).toBe(place)
    await expect(page).toHaveURL('/jobs')
    const second = await openLate(page, 'Job 20')
    await page.goBack()
    await expect.poll(() => scrolled(page)).toBe(second)
    // The history has no ad left, so the next step back leaves the page Jobs.
    await page.goBack()
    await expect(page).not.toHaveURL(/jobs/)
  })

  test('the place is still known after a look at another page', async ({ page }) => {
    const place = await openLate(page, 'Job 25')
    await page.getByRole('link', { name: 'Letters' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Letters' })).toBeVisible()
    await page.goBack()
    await expect(ad(page, 'Job 25')).toBeVisible()
    await page.getByRole('button', { name: 'All jobs' }).click()
    await expect.poll(() => scrolled(page)).toBe(place)
  })

  test('after "Not for me" I am back at the list, and "Undo" opens no ad', async ({ page }) => {
    const place = await openLate(page, 'Job 25')
    await ad(page, 'Job 25').getByRole('button', { name: 'Not for me' }).click()
    await expect(tab(page, '29 jobs')).toBeVisible()
    await expect(row(page, 'Job 26').getByRole('link')).toBeFocused()
    await expect.poll(() => scrolled(page)).toBe(place)
    await expect(page).toHaveURL('/jobs')
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(row(page, 'Job 25')).toBeVisible()
    await expect(page.getByRole('article')).toHaveCount(0)
  })

  test('an ad that I have opened with its address leads to the list too', async ({ page }) => {
    await page.goto('/jobs?job=3')
    await page.getByRole('button', { name: 'All jobs' }).click()
    await expect(rows(page)).toHaveCount(30)
    await expect(page).toHaveURL('/jobs')
  })

  test('nothing is wider than the window, and the bar covers neither the list nor the ad', async ({ page }) => {
    for (const width of [320, 390, 688, 1024]) {
      await page.setViewportSize({ width, height: 844 })
      for (const path of ['/jobs', '/jobs?job=3']) {
        await page.goto(path)
        const end = path === '/jobs' ? rows(page).last() : page.getByText('Wir arbeiten mit Vue 3.')
        await expect(end).toBeVisible()
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
        const box = (await end.boundingBox())!
        expect(box.y + box.height).toBeLessThanOrEqual((await page.getByRole('navigation', { name: 'Main' }).boundingBox())!.y)
      }
    }
  })
})
