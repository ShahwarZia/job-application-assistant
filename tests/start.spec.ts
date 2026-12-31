import { expect, test } from '@playwright/test'
import { answerFacts, answerInterview, CAREER, topic } from './data'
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
  await expect(page.getByRole('heading', { name: 'Home', level: 1 })).toBeVisible()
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
  await answerSetup(page, { profile: 'missing', contact: 'missing', me: 'missing', model: 'missing' })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Three steps, then your first jobs' })).toBeVisible()
  const open = page.locator('[aria-current=step]')
  await expect(open).toContainText('Contact')
  await expect(open.getByRole('link', { name: 'Start' })).toHaveAttribute('href', '/data/contact')
  await expect(page.getByText('(done)')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'The key for the AI model is missing' })).toBeInViewport()
  await expect(page.getByText('Start the demo with pnpm demo')).toBeVisible({ visible: !isMobile })
})

test('with me.toml, steps 1 and 3 are done and the CV is open', async ({ page }) => {
  const setup = await answerSetup(page, { profile: 'broken' })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Contact (done)' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Interview (done)' })).toBeVisible()
  const open = page.locator('[aria-current=step]')
  await expect(open).toContainText('Your CV')
  await expect(open).toContainText('Your saved profile is broken. The terminal says why.')
  await expect(open.getByRole('link')).toHaveCount(0) // a new CV is compared with it first, so it is no way out
  await expect(page.getByText('AI model')).toHaveCount(0)
  setup.profile = 'missing'
  await page.reload()
  await expect(open.getByRole('link', { name: 'Choose your CV' })).toHaveAttribute('href', '/data/cv')
})

test('my name and address alone are not enough for the interview', async ({ page }) => {
  const setup = await answerSetup(page, { me: 'missing' })
  const interview = await answerInterview(page, [])
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Contact (done)' })).toBeVisible()
  const open = page.locator('[aria-current=step]')
  await expect(open).toContainText('Interview')
  await expect(open.getByRole('link', { name: 'Start the interview' })).toHaveAttribute('href', '/data/interview')
  interview.topics = [topic('a', ['Who are you?'])]
  await page.reload()
  await expect(open.getByRole('link', { name: 'Go on' })).toBeVisible()
  setup.me = 'broken' // a mistake in one of the facts
  await page.reload()
  await expect(open).toContainText('Your me.toml is broken. The terminal says why.')
  await expect(open.getByRole('link')).toHaveCount(0) // the interview couldn't save a fact
})

test('the interview ends the first start, and without a fact it never sends me in a circle', async ({ page }) => {
  const setup = await answerSetup(page, { me: 'missing' })
  const my = await answerFacts(page, [], CAREER)
  await answerInterview(page, [topic('a', ['Who are you?'])])
  await page.goto('/')
  await page.getByRole('link', { name: 'Go on' }).click()
  await page.getByRole('button', { name: 'Skip this topic' }).click()
  await expect(page.getByText('You have no fact yet')).toBeVisible()
  await expect(page.getByRole('link', { name: 'See the jobs' })).toHaveCount(0) // Home would lead back to this page
  await page.getByRole('link', { name: 'Write a fact' }).click()
  await page.getByRole('button', { name: 'Add your first fact' }).click()
  await page.getByRole('textbox', { name: 'A fact about you' }).fill('Ich lerne gern.')
  setup.me = 'ok'
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect.poll(() => my.sent).toHaveLength(1)
  await page.goto('/data/interview')
  await expect(page.getByText('You have 1 fact for your letters.')).toBeVisible()
  await page.getByRole('link', { name: 'See the jobs' }).click()
  await expect(page.getByRole('heading', { name: 'Home', level: 1 })).toBeVisible()
})

test('if only the settings for the model are missing, no step is open', async ({ page }) => {
  await answerSetup(page, { model: 'missing' })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'One setting, then your first jobs' })).toBeVisible()
  // Visible without scrolling, because nothing works until it is solved.
  await expect(page.getByText('Copy .env.example to .env')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('[aria-current=step]')).toHaveCount(0)
})

test('if the settings for the model are broken, it says where the reason is', async ({ page }) => {
  await answerSetup(page, { model: 'broken' })
  await page.goto('/')
  await expect(page.getByText('The terminal says what is wrong.')).toBeInViewport()
})

test('the drawings of the steps never touch each other', async ({ page }) => {
  await answerSetup(page, { model: 'missing' })
  // Wider than a phone, the texts need only one line, and the steps get lower.
  for (const width of [390, 560, 1000, 1280]) {
    await page.setViewportSize({ width, height: 832 })
    await page.goto('/')
    const sheets = page.locator('li > .\\@container')
    await expect(sheets).toHaveCount(4)
    const boxes = await sheets.evaluateAll(all => all.map(sheet => sheet.getBoundingClientRect()).map(({ x, y, right, bottom }) => ({ x, y, right, bottom })))
    for (const [i, box] of boxes.slice(1).entries()) {
      const before = boxes[i]!
      expect(Math.max(box.y - before.bottom, box.x - before.right), `gap at ${width} px`).toBeGreaterThanOrEqual(16)
    }
  }
})
