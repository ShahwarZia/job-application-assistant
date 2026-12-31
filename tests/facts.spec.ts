import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { SavedFact } from '../app/types'
import { answerFacts, CAREER } from './data'
import { answerSetup } from './setup'

const MUSTER = { kind: 'work', employer: 'Muster Praxissoftware GmbH' } as const
const FACTS: SavedFact[] = [
  { id: 'F1', text: 'Ich habe drei Jahre mit Vue 3 gearbeitet.', place: MUSTER },
  { id: 'F2', text: 'Ich habe zwei Werkstudenten eingearbeitet.', place: MUSTER },
  { id: 'F7', text: 'Ich zeichne jede Idee zuerst auf Papier.', place: { kind: 'about_me', employer: '' } },
]
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const group = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const fact = (page: Page, text: string) => page.getByRole('button', { name: `Change: ${text}` })
const field = (page: Page) => page.getByRole('textbox', { name: 'A fact about you' })
async function choosePlace(page: Page, name: string) {
  await page.getByRole('combobox', { name: 'Where it belongs' }).click()
  await page.getByRole('option', { name, exact: true }).click()
}

async function openFacts(page: Page, facts = FACTS, career: typeof CAREER | null = CAREER) {
  const setup = await answerSetup(page)
  const server = await answerFacts(page, facts, career)
  await page.goto('/data/facts')
  await expect(page.getByRole('heading', { name: 'My facts', level: 1 })).toBeVisible()
  return { setup, server }
}

test('I correct a fact right where it stands, also with the keyboard', async ({ page }) => {
  const { server } = await openFacts(page)
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([MUSTER.employer, 'About you'])
  await fact(page, FACTS[0]!.text).focus()
  await page.keyboard.press('Enter')
  await expect(field(page)).toBeFocused()
  await field(page).fill('Ich habe vier Jahre mit Vue 3 gearbeitet.')
  await button(page, 'Save').press('Enter')
  await expect(fact(page, 'Ich habe vier Jahre mit Vue 3 gearbeitet.')).toBeFocused()
  await expect(group(page, MUSTER.employer).getByRole('listitem')).toHaveText([/vier Jahre/, /Werkstudenten/])
  expect(server.sent).toEqual([{ text: 'Ich habe vier Jahre mit Vue 3 gearbeitet.', place: MUSTER }])
})

test('"Cancel" changes nothing', async ({ page }) => {
  const { server } = await openFacts(page)
  await fact(page, FACTS[0]!.text).click()
  await field(page).fill('Falsch')
  await button(page, 'Cancel').click()
  await expect(fact(page, FACTS[0]!.text)).toBeFocused()
  await fact(page, FACTS[0]!.text).click()
  await expect(field(page)).toHaveValue(FACTS[0]!.text)
  expect(server.sent).toEqual([])
})

test('a new fact can belong to an employer from my CV that has no fact yet', async ({ page }) => {
  const jobs = structuredClone(CAREER)
  jobs.stations.push({ kind: 'work', title: 'Freelancer', place: '', time: '', lines: [] })
  const { server } = await openFacts(page, FACTS, jobs)
  await group(page, 'About you').getByRole('button', { name: 'Add a fact' }).click()
  await expect(button(page, 'Save')).toBeDisabled()
  await field(page).fill('Ich habe einen Shop gebaut.')
  await choosePlace(page, 'Freelancer')
  await button(page, 'Save').click()
  await expect(group(page, 'Freelancer').getByRole('listitem')).toHaveText([/Ich habe einen Shop gebaut/])
  await expect(fact(page, 'Ich habe einen Shop gebaut.')).toBeFocused()
  expect(server.sent).toEqual([{ text: 'Ich habe einen Shop gebaut.', place: { kind: 'work', employer: 'Freelancer' } }])
})

test('without a career, a fact can still get another place', async ({ page }) => {
  await openFacts(page, FACTS, null)
  await fact(page, FACTS[2]!.text).click()
  await page.getByRole('combobox', { name: 'Where it belongs' }).click()
  await expect(page.getByRole('option')).toHaveText([MUSTER.employer, 'Own projects', 'Education', 'About you'])
  await page.getByRole('option', { name: 'Education' }).click()
  await button(page, 'Save').click()
  await expect(group(page, 'Education').getByRole('listitem')).toHaveText([/Idee/])
  await expect(fact(page, FACTS[2]!.text)).toBeFocused()
})

test('a text that is new in one place stays while the last fact there moves away', async ({ page }) => {
  await openFacts(page)
  const about = group(page, 'About you')
  await about.getByRole('button', { name: 'Add a fact' }).click()
  await field(page).fill('Ich lerne gern.')
  await fact(page, FACTS[2]!.text).click()
  await about.getByRole('listitem').getByRole('combobox').click()
  await page.getByRole('option', { name: 'Education' }).click()
  await about.getByRole('listitem').getByRole('button', { name: 'Save' }).click()
  await expect(group(page, 'Education').getByRole('listitem')).toHaveCount(1)
  await expect(field(page)).toHaveValue('Ich lerne gern.')
})

test('if the API refuses a fact, the reason stands there and my text stays, and no console holds it', async ({ page }) => {
  const logs: string[] = []
  page.on('console', message => logs.push(message.text()))
  const { server } = await openFacts(page)
  server.refusal = 'your fact holds your contact details (phone), and they must not go to a model. Take them out first'
  await fact(page, FACTS[0]!.text).click()
  await field(page).fill('Meine Nummer ist 030 23125042.')
  await button(page, 'Save').click()
  await expect(group(page, MUSTER.employer).getByRole('listitem').first().getByRole('alert')).toContainText('Your fact holds your contact details (phone)')
  await expect(field(page)).toHaveValue('Meine Nummer ist 030 23125042.')
  await expect(field(page)).toBeEditable()
  server.refusal = ''
  await field(page).fill('Ich telefoniere gern.')
  await button(page, 'Save').click()
  await expect(fact(page, 'Ich telefoniere gern.')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(logs.join()).not.toMatch(/Nummer|23125042|telefoniere/)
})

test('a fact that is too long can\'t be saved, and the page says how long it is', async ({ page }) => {
  const { server } = await openFacts(page)
  await fact(page, FACTS[0]!.text).click()
  await field(page).fill('x'.repeat(401))
  await expect(page.getByText('401 characters, and 400 are the most.')).toBeVisible()
  await expect(button(page, 'Save')).toBeDisabled()
  await field(page).fill(`${'x'.repeat(400)}  `) // the API drops the spaces
  await button(page, 'Save').click()
  await expect(field(page)).toHaveCount(0)
  expect(server.facts[0]!.text).toHaveLength(400)
})

test('deleting asks once, and without the last fact I can add a first one', async ({ page }) => {
  const { setup, server } = await openFacts(page, [FACTS[2]!])
  await fact(page, FACTS[2]!.text).click()
  await button(page, 'Delete').click()
  await expect(button(page, 'Keep it')).toBeFocused()
  await button(page, 'Keep it').click()
  expect(server.facts).toHaveLength(1)
  await button(page, 'Delete').click()
  setup.me = 'missing' // as the API says it without a fact
  await button(page, 'Delete').click()
  await expect(button(page, 'Add a fact')).toBeFocused()
  expect(server.facts).toEqual([])
  await page.getByRole('link', { name: 'Home' }).first().click()
  await expect(page.getByRole('heading', { name: 'Three steps, then your first jobs' })).toBeVisible()

  await page.goto('/data/facts')
  await button(page, 'Add your first fact').click()
  await field(page).fill('Ich lerne gern.')
  setup.me = 'ok'
  await button(page, 'Save').click()
  await expect(group(page, 'About you').getByRole('listitem')).toHaveText([/Ich lerne gern/])
  await page.getByRole('link', { name: 'Home' }).first().click()
  await expect(page.getByRole('heading', { name: 'Home', level: 1 })).toBeVisible()
})

test('if another window has deleted the fact, my text is still there until I close it', async ({ page }) => {
  const { server } = await openFacts(page)
  await fact(page, FACTS[0]!.text).click()
  await field(page).fill('Mein neuer Text')
  server.facts = server.facts.slice(1)
  await button(page, 'Save').click()
  await expect(page.getByRole('alert')).toHaveText('Another window has deleted this fact. Copy your text if you still need it.')
  await expect(field(page)).toHaveValue('Mein neuer Text')
  await expect(button(page, 'Save')).toHaveCount(0)
  await button(page, 'Close').click()
  await expect(group(page, MUSTER.employer).getByRole('listitem')).toHaveText([/Werkstudenten/])
  // To delete it is no problem then, because that is what I wanted.
  await fact(page, FACTS[1]!.text).click()
  server.facts = []
  await button(page, 'Delete').click()
  await button(page, 'Delete').click()
  await expect(fact(page, FACTS[1]!.text)).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('with a broken file, the page says so and offers no new fact', async ({ page }) => {
  await answerSetup(page, { me: 'broken' })
  await page.route('**/api/career', route => route.fulfill({ json: CAREER }))
  await page.route('**/api/facts', route => route.fulfill({ status: 409, json: { detail: 'your me.toml can\'t be used, the terminal says why' } }))
  await page.goto('/data/facts')
  await expect(page.getByRole('alert')).toHaveText('Your me.toml can\'t be used, the terminal says why.')
  await expect(page.getByRole('button', { name: /^Add/ })).toHaveCount(0)
})

test('on a desktop the place stands on the left of its facts, and they go to the right edge of the page', async ({ page, isMobile }) => {
  await openFacts(page)
  const title = (await page.getByRole('heading', { name: MUSTER.employer }).boundingBox())!
  const first = (await fact(page, FACTS[0]!.text).boundingBox())!
  if (isMobile) return expect(first.y).toBeGreaterThan(title.y + title.height)
  expect(first.x).toBeGreaterThan(title.x + title.width)
  expect(first.y).toBe(title.y)
  expect(page.viewportSize()!.width - first.x - first.width).toBeLessThan(60)
})

test('the form for my first fact is as wide as the page', async ({ page }) => {
  await openFacts(page, [])
  await button(page, 'Add your first fact').click()
  const { x, width } = (await field(page).boundingBox())!
  expect(page.viewportSize()!.width - x - width).toBeLessThan(80)
})
