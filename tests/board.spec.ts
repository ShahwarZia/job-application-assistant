import { expect, test } from '@playwright/test'
import { answerJobs, answerLetters, job, letter, writing } from './answers'
import { cards, column, head } from './board'
import { stopClock } from './clock'

const jobs = (count: number) => Array.from({ length: count }, (_, index) => job(`${index + 1}`))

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
  await page.getByRole('link', { name: isMobile ? 'and 33 more' : 'and 31 more' }).click()
  await expect(page).toHaveURL('/jobs')
  await expect(page.getByRole('list', { name: 'Jobs', exact: true }).locator('> li')).toHaveCount(37)
})

test('of many letters, the link to the others leads to the page Letters', async ({ page, isMobile }) => {
  await answerJobs(page, [])
  const states = [{ kind: 'review' as const }, { kind: 'exported' as const }]
  await answerLetters(page, states.flatMap((state, group) => Array.from({ length: 8 }, (_, index) => letter(`${group * 8 + index + 1}`, state))))
  for (const name of ['Needs you', 'Approved']) {
    await page.goto('/')
    await head(page, name).click()
    await column(page, name).getByRole('link', { name: isMobile ? 'and 4 more' : 'and 2 more' }).press('Enter')
    await expect(page).toHaveURL('/letters')
    await expect(page.getByRole('heading', { level: 1, name: 'Letters' })).toBeVisible()
  }
})

test('without more jobs, a button leads to the search, also from the narrow column', async ({ page, isMobile }) => {
  await answerJobs(page, [])
  const letters = await answerLetters(page, [])
  await page.goto('/')
  await expect(page.getByText('No more jobs here. With other words you find more.')).toBeVisible()
  await page.getByRole('link', { name: 'Change the search' }).click()
  await expect(page).toHaveURL('/jobs')
  await expect(page.getByRole('button', { name: 'Change' })).toBeVisible()
  if (isMobile) return // a phone has no narrow column
  letters.letters = [letter('1', { kind: 'review' })]
  await page.goto('/')
  await expect(head(page, 'Needs you')).toHaveAttribute('aria-expanded', 'true')
  const button = column(page, 'Found').getByRole('link', { name: 'Change the search' })
  expect((await button.boundingBox())!.height).toBeLessThan(50) // one line, it fits into the column
  await button.click()
  await expect(page).toHaveURL('/jobs')
})

test('the cards slide to their place, but not if the system asks for less motion', async ({ page }) => {
  await answerLetters(page, [])
  await answerJobs(page, jobs(4))
  /** Whether a card slides right after the click. */
  const slides = () => page.evaluate(async () => {
    document.querySelector<HTMLElement>('li > div > button')!.click()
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
  await expect(page.getByText('The app searches for jobs.')).toBeVisible()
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

test('the column that needs you is wide first, and after that only a click changes it', async ({ page, isMobile }) => {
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
  await expect(page.getByRole('img', { name: 'The job ad' })).toBeVisible({ visible: !isMobile })

  await page.reload()
  await expect(head(page, 'Needs you')).toHaveAttribute('aria-expanded', 'true')
})

test('the job in front is still the same one after a look into another column', async ({ page, isMobile }) => {
  await answerLetters(page, [])
  await answerJobs(page, jobs(4))
  await page.goto('/')
  await cards(page).nth(1).click()
  await head(page, 'Approved').click()
  if (!isMobile) await expect(column(page, 'Found').getByRole('heading', { level: 3 })).toHaveText('Job 2')
  await head(page, 'Found').click()
  await expect(cards(page).first()).toHaveText('Job 2')
})

test('the columns and the cards work with the keyboard', async ({ page }) => {
  await answerLetters(page, [])
  await answerJobs(page, jobs(3))
  await page.goto('/')
  await page.getByRole('button', { name: 'Job 2' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('article', { name: 'Job 2' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Open on arbeitsagentur.de' })).toBeFocused() // and not the start of the page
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

test('on a phone and a tablet, one step fills the page', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a desktop has four columns')
  await answerJobs(page, jobs(12))
  await answerLetters(page, [letter('1', { kind: 'exported' })])
  for (const width of [320, 390, 1024]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    await expect(head(page, 'Found')).toHaveText(/11/)
    // Nothing is wider than the window, and on a tablet the card stays easy to read.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    expect((await page.getByRole('article').boundingBox())!.width).toBeLessThanOrEqual(640)
  }
  await head(page, 'Approved').click()
  await expect(column(page, 'Found')).toHaveCount(0)
  await expect(column(page, 'Approved').getByRole('article')).toBeVisible()
})

test('on a phone, the steps stay at the top, and another step starts at its top', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a desktop has four columns')
  const server = await answerJobs(page, jobs(2))
  server.adText = `Titel\n${'Wir arbeiten mit Vue 3.\n'.repeat(80)}`
  await answerLetters(page, [])
  await page.goto('/')
  await expect(page.getByText('Wir arbeiten mit').last()).toBeAttached()
  await page.evaluate(() => window.scrollTo(0, 1500))
  await expect(head(page, 'Needs you')).toBeInViewport({ ratio: 1 })
  await head(page, 'Needs you').click()
  await head(page, 'Found').click()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})

test('"Not for me" takes a job off the board, and "Undo" puts it in front again', async ({ page }) => {
  await answerLetters(page, [])
  await answerJobs(page, jobs(4))
  await page.goto('/')
  await cards(page).nth(1).click()
  await page.getByRole('article', { name: 'Job 2' }).getByRole('button', { name: 'Not for me' }).click()
  await expect(cards(page)).toHaveText(['Job 3', 'Job 4', 'Job 1'])
  await expect(page.getByText('Job 2 is off your list', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(cards(page)).toHaveText(['Job 2', 'Job 3', 'Job 4', 'Job 1'])
  await expect(page.getByText('Job 2 is off your list', { exact: true })).toHaveCount(0)
})

test('"Undo" is there for 8 seconds', async ({ page }) => {
  await page.clock.install()
  await answerLetters(page, [])
  await answerJobs(page, jobs(2))
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Not for me' })).toBeVisible()
  await stopClock(page)
  await page.getByRole('button', { name: 'Not for me' }).click()
  const undo = page.getByRole('button', { name: 'Undo' })
  await expect(undo).toBeVisible()
  await page.mouse.move(0, 0) // the time stops while the mouse is on the message
  await page.clock.runFor(7000)
  await expect(undo).toBeVisible()
  await page.clock.runFor(2000)
  await expect(undo).toHaveCount(0)
})

test('if a job can\'t be hidden, it stays and a message says why', async ({ page }) => {
  await answerLetters(page, [])
  const server = await answerJobs(page, jobs(2))
  await page.goto('/')
  await expect(cards(page)).toHaveCount(2)
  server.isDown = true
  await page.getByRole('button', { name: 'Not for me' }).click()
  await expect(page.getByText('The job is still on your list', { exact: true })).toBeVisible()
  await expect(cards(page)).toHaveText(['Job 1', 'Job 2'])
})

test('on a phone, the two buttons are below each other and as wide as the card', async ({ page, isMobile }) => {
  await answerLetters(page, [])
  await answerJobs(page, jobs(1))
  await page.goto('/')
  const box = async (name: string) => (await page.getByRole('article').getByRole('button', { name }).boundingBox())!
  await expect(page.getByRole('article')).toBeVisible()
  const [write, drop] = [await box('Write letter'), await box('Not for me')]
  if (isMobile) {
    expect(drop.y).toBeGreaterThan(write.y + write.height)
    expect(drop.width).toBe(write.width)
  }
  else expect(drop.y).toBe(write.y)
})

test('a click anywhere in a narrow column opens it, but its button does only its own job', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone has no narrow column')
  await answerJobs(page, jobs(2))
  const server = await answerLetters(page, [letter('8', { kind: 'review' }), letter('9', { kind: 'exported' })])
  await page.goto('/')
  for (const name of ['Being written', 'Approved', 'Found', 'Needs you']) {
    const { width, height } = (await column(page, name).boundingBox())!
    await column(page, name).click({ position: { x: width / 2, y: height - 10 } }) // far below its content
    await expect(head(page, name)).toHaveAttribute('aria-expanded', 'true')
  }
  await column(page, 'Approved').getByRole('img', { name: 'The approved letter' }).click()
  await expect(head(page, 'Approved')).toHaveAttribute('aria-expanded', 'true')
  await column(page, 'Found').getByRole('button', { name: 'Write letter' }).click()
  await expect.poll(() => server.letters.length).toBe(3)
  await expect(head(page, 'Approved')).toHaveAttribute('aria-expanded', 'true')
})
