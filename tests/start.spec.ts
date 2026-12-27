import { expect, test } from '@playwright/test'
import { answerSetup } from './setup'

test('"Starting ..." is there until the API answers', async ({ page }) => {
  let ready = false
  let questions = 0
  await page.route('**/api/setup', (route) => {
    questions++
    return ready ? route.continue() : route.fulfill({ status: 502, json: {} })
  })
  await page.goto('/')
  await expect(page.getByText('Starting ...')).toBeVisible()
  await expect.poll(() => questions).toBeGreaterThan(1)
  await expect(page.getByText('Starting ...')).toBeVisible()
  ready = true
  await expect(page.getByRole('heading', { name: 'Everything is ready' })).toBeVisible()
})

test('after a minute, it says to look into the terminal', async ({ page }) => {
  await page.clock.install()
  await page.route('**/api/setup', route => route.fulfill({ status: 502, json: {} }))
  await page.goto('/')
  await expect(page.getByText('Starting ...')).toBeVisible()
  await expect(page.getByText('Look into the terminal')).toHaveCount(0)
  await page.clock.fastForward(61_000)
  await expect(page.getByText('This takes longer than usual. Look into the terminal.')).toBeVisible()
})

test('without any file, the first step is open', async ({ page, isMobile }) => {
  await answerSetup(page, { profile: 'missing', me: 'missing', model: 'missing' })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Three steps, then your first jobs' })).toBeVisible()
  const open = page.locator('[aria-current=step]')
  await expect(open).toContainText('Contact')
  await expect(open).toContainText('the terminal says which file is missing.')
  await expect(page.getByText('(done)')).toHaveCount(0)
  await expect(page.getByText('The settings for the model are missing.')).toBeVisible()
  await expect(page.getByText('Start the demo with pnpm demo')).toBeVisible({ visible: !isMobile })
})

test('with me.toml, steps 1 and 3 are done and the CV is open', async ({ page }) => {
  await answerSetup(page, { profile: 'broken' })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Contact (done)' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Interview (done)' })).toBeVisible()
  const open = page.locator('[aria-current=step]')
  await expect(open).toContainText('Your CV')
  await expect(open).toContainText('the terminal says which file is broken.')
  await expect(page.getByText('settings for the model')).toHaveCount(0)
})

test('if only the settings for the model are missing, no step is open', async ({ page }) => {
  await answerSetup(page, { model: 'missing' })
  await page.goto('/')
  await expect(page.getByText('Copy .env.example to .env and fill it in.')).toBeVisible()
  await expect(page.locator('[aria-current=step]')).toHaveCount(0)
})
