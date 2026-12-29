import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { answerJobs, answerLetters, job, letter, writing } from './answers'
import { cards, head } from './board'
import { answerSetup } from './setup'

const rows = (page: Page) => page.getByRole('list', { name: 'Jobs', exact: true }).locator('> li')
const row = (page: Page, name: string) => rows(page).filter({ has: page.getByRole('link', { name, exact: true }) })
const ad = (page: Page, name: string) => page.getByRole('article', { name, exact: true })
const tab = (page: Page, name: string) => page.getByRole('group', { name: 'Which jobs' }).getByRole('button', { name, exact: true })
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

test('without an answer of the job board, the page says so, and "Try again" searches again', async ({ page }) => {
  const server = await answerJobs(page, jobs(2), null)
  await answerLetters(page, [])
  server.isDown = true
  await page.goto('/jobs')
  await expect(page.getByText('The job board gave no usable answer.')).toBeVisible()
  server.isDown = false
  await page.getByRole('button', { name: 'Try again' }).click()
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
