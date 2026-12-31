import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { CvPiece } from '../app/types'
import { answerSetup } from './setup'

const PIECES: CvPiece[] = [
  { text: 'Erika Mustermann', hidden: true },
  { text: ' 🎨\nWas ich gemacht habe\n2021 – heute Softwareentwicklerin, Muster GmbH\nWer mich kennt: Karl Beispiel, ', hidden: false },
  { text: '0151 23125043', hidden: true },
  { text: '\nHobby: Tauchen', hidden: false },
]
const FILE = { name: 'cv.md', mimeType: 'text/markdown', buffer: Buffer.from('# Erika') }
const paper = (page: Page) => page.getByRole('document', { name: 'Text of your CV' })
const hideIt = (page: Page) => page.getByRole('button', { name: 'Hide it from the AI' })
const choose = (page: Page) => page.locator('input[type=file]')

/** Answers the two requests of the page itself. The result holds what was sent to the AI. */
async function answerCv(page: Page, pieces = PIECES) {
  const sent: string[] = []
  await page.route('**/api/profile/cv', route => route.fulfill({ json: pieces }))
  await page.route('**/api/profile/draft', (route) => {
    sent.push(route.request().postData()!)
    return route.fulfill({ status: 502, json: { detail: 'the model gave no usable answer, the terminal says why' } })
  })
  return sent
}

/** Chooses the file and waits for its text. */
async function openText(page: Page) {
  await page.goto('/data/cv')
  await choose(page).setInputFiles(FILE)
  await expect(paper(page)).toBeVisible()
}

/** Marks a text as you do it: the browser says so with `selectionchange`. From `from` to the end of `to`. */
const markText = (page: Page, from: string, to = from) => page.evaluate(([from, to]) => {
  const walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  let started = false
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const start = node.textContent!.indexOf(from!)
    if (!started && start >= 0) {
      range.setStart(node, start)
      started = true
    }
    const end = node.textContent!.indexOf(to!)
    if (started && end >= 0) {
      range.setEnd(node, end + to!.length)
      break
    }
  }
  getSelection()!.removeAllRanges()
  getSelection()!.addRange(range)
}, [from, to])

test.beforeEach(({ page }) => answerSetup(page))

test('what I hide never goes out, and what I bring back does', async ({ page }) => {
  const logs: string[] = []
  page.on('console', message => logs.push(message.text()))
  const sent = await answerCv(page)
  await openText(page)
  await expect(page.getByRole('heading', { name: 'What the AI may see' })).toBeFocused()
  await expect(paper(page)).toHaveText(PIECES.map(piece => piece.text).join(''), { useInnerText: false })
  await expect(hideIt(page)).toHaveCount(0)

  await markText(page, 'Karl Beispiel')
  await hideIt(page).click()
  await expect(page.getByRole('button', { name: 'Hidden: Karl Beispiel. Show it to the AI' })).toBeVisible()
  await expect(hideIt(page)).toHaveCount(0)
  await page.getByRole('button', { name: /^Hidden: 0151/ }).click()
  await expect(page.getByRole('button', { name: /^Hidden:/ })).toHaveCount(2)

  await page.getByRole('button', { name: 'Send this text to the AI' }).click()
  await expect(page.getByRole('alert')).toHaveText('The model gave no usable answer, the terminal says why.')
  expect(JSON.parse(sent[0]!)).toEqual({ text: '  🎨\nWas ich gemacht habe\n2021 – heute Softwareentwicklerin, Muster GmbH\nWer mich kennt:  , 0151 23125043\nHobby: Tauchen' })
  for (const hidden of ['Erika', 'Mustermann', 'Karl', 'Beispiel']) expect(sent.join()).not.toContain(hidden)
  await expect(paper(page)).toContainText('Karl Beispiel') // nothing is lost, so I can send it again
  expect(logs.join()).not.toMatch(/Karl|Muster|Tauchen/)
})

test('a mark can start outside of the page and go over a black part', async ({ page }) => {
  await answerCv(page)
  await openText(page)
  await markText(page, 'What the AI may see', 'Was ich')
  await hideIt(page).click()
  await expect(page.getByRole('button', { name: /^Hidden:/ })).toHaveText(['Erika Mustermann 🎨\nWas ich', '0151 23125043'], { useInnerText: false })
  await markText(page, 'What the AI may see') // nothing of the page is in it
  await expect(hideIt(page)).toHaveCount(0)
})

test('if everything is black, nothing goes out', async ({ page }) => {
  const sent = await answerCv(page)
  await openText(page)
  await markText(page, 'Erika', 'Tauchen')
  await hideIt(page).click()
  await page.getByRole('button', { name: 'Send this text to the AI' }).click()
  await expect(page.getByRole('alert')).toHaveText('Everything is black, so there is nothing to send.')
  expect(sent).toEqual([])
})

test('the text is only in the memory of the tab: there after another page, gone after a reload', async ({ page }) => {
  await answerCv(page)
  await openText(page)
  await markText(page, 'Karl Beispiel')
  await hideIt(page).click()
  await page.getByRole('link', { name: 'My data' }).first().click()
  await expect(page.getByRole('heading', { name: 'My data', level: 1 })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('button', { name: /^Hidden: Karl/ })).toBeVisible()
  const kept = await page.evaluate(() => [document.cookie, JSON.stringify(localStorage), JSON.stringify(sessionStorage), location.href, JSON.stringify(history.state)].join())
  expect(kept).not.toMatch(/Karl|Muster|Tauchen/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Your CV' })).toBeVisible()
})

test('a file that can\'t be read has a reason, and the same file works after I have corrected it', async ({ page }) => {
  await answerCv(page)
  let works = false
  await page.route('**/api/profile/cv', route => works ? route.fallback() : route.fulfill({ status: 409, json: { detail: 'the CV has no text' } }))
  await page.goto('/data/cv')
  await choose(page).setInputFiles(FILE)
  await expect(page.getByRole('alert')).toHaveText('The CV has no text.')
  expect(await choose(page).evaluate((input: HTMLInputElement) => input.value)).toBe('') // otherwise the browser sees no change
  works = true
  await choose(page).setInputFiles(FILE)
  await expect(paper(page)).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.getByRole('button', { name: 'Take another file' }).click()
  await expect(choose(page)).toBeAttached()
})

test('I can drop a file, and one that I drop beside the field doesn\'t open in the browser', async ({ page }) => {
  await answerCv(page)
  await page.goto('/data/cv')
  const drop = (selector: string) => page.locator(selector).evaluate((element) => {
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(new File(['# Erika'], 'cv.md'))
    const event = new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true })
    element.dispatchEvent(event)
    return event.defaultPrevented
  })
  expect(await drop('aside')).toBe(true)
  await expect(choose(page)).toBeAttached()
  expect(await drop('label:has(input[type=file])')).toBe(true)
  await expect(paper(page)).toBeVisible()
  expect(await drop('aside')).toBe(true)
})

test('without a contact, the page asks for it first, and then it goes on with the CV', async ({ page }) => {
  const setup = await answerSetup(page, { contact: 'missing', profile: 'missing', me: 'missing' })
  await page.route('**/api/contact', (route) => {
    setup.contact = 'ok'
    return route.fulfill({ json: {} })
  })
  await page.goto('/data/cv')
  await expect(page.getByRole('heading', { name: 'First your name' })).toBeVisible()
  await expect(choose(page)).toHaveCount(0)
  await page.getByRole('link', { name: 'Name and address' }).click()
  await expect(page.getByRole('form').getByRole('textbox')).toHaveCount(5)
  for (const field of await page.getByRole('form').getByRole('textbox').all()) await field.fill('Erika')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Your CV' })).toBeVisible()
})

test('with a broken profile, the page says so before I work on the CV', async ({ page }) => {
  await answerSetup(page, { profile: 'broken' })
  await page.goto('/data/cv')
  await expect(page.getByRole('heading', { name: 'Your profile is broken' })).toBeVisible()
  await expect(choose(page)).toHaveCount(0)
})

test.describe('with a mouse', () => {
  test.skip(({ isMobile }) => isMobile, 'a phone has none')

  test('a double click hides one word, also at the left edge', async ({ page }) => {
    await answerCv(page)
    await openText(page)
    const box = (await paper(page).boundingBox())!
    await page.mouse.dblclick(box.x + 45, box.y + 30 + 26 * 1.5) // "Was", the first word of the second line
    await expect(hideIt(page)).toBeInViewport({ ratio: 1 })
    expect((await hideIt(page).boundingBox())!.x).toBeGreaterThanOrEqual(box.x)
    await hideIt(page).click()
    await expect(page.getByRole('button', { name: 'Hidden: Was. Show it to the AI' })).toBeVisible()
  })

  test('the button comes when I release the mouse, and a mark that ends in a black part brings nothing back', async ({ page }) => {
    await answerCv(page)
    await openText(page)
    const phone = (await page.getByRole('button', { name: /^Hidden: 0151/ }).boundingBox())!
    await page.mouse.move(phone.x - 60, phone.y + 12)
    await page.mouse.down()
    await page.mouse.move(phone.x + 40, phone.y + 12, { steps: 5 })
    await expect.poll(() => page.evaluate(() => String(getSelection()))).toContain('0151')
    await expect(hideIt(page)).toHaveCount(0)
    await page.mouse.up()
    await expect(hideIt(page)).toBeVisible()
    await expect(page.getByRole('button', { name: /^Hidden:/ })).toHaveCount(2)
  })
})

test('on a phone, the button stands above "Send this text"', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'on a desktop it stands next to the mark')
  await answerCv(page)
  await openText(page)
  await markText(page, 'Karl Beispiel')
  await expect(hideIt(page)).toBeInViewport({ ratio: 1 })
  const button = (await hideIt(page).boundingBox())!
  const send = (await page.getByRole('button', { name: 'Send this text to the AI' }).boundingBox())!
  expect(button.y + button.height).toBeLessThan(send.y)
  await hideIt(page).tap()
  await expect(page.getByRole('button', { name: /^Hidden: Karl/ })).toBeVisible()
})

test('the text of the CV goes down to the edge of the window, beside the bar', async ({ page, isMobile }) => {
  test.skip(isMobile, 'on a phone the bar lies below the text')
  await answerCv(page, [{ text: 'Vue 3\n'.repeat(100), hidden: false }])
  await openText(page)
  const box = (await page.locator('section').filter({ has: paper(page) }).boundingBox())!
  expect(box.y + box.height).toBe(page.viewportSize()!.height)
})
