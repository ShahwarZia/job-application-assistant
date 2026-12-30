import { expect, test } from '@playwright/test'
import { ERIKA } from './data'
import { answerSetup } from './setup'

test('a new user types name and address, and goes on with the CV', async ({ page }) => {
  const setup = await answerSetup(page, { contact: 'missing', profile: 'missing', me: 'missing' })
  const saved: unknown[] = []
  await page.route('**/api/contact', (route) => {
    saved.push(route.request().postDataJSON())
    setup.contact = 'ok'
    return route.fulfill({ json: ERIKA })
  })
  await page.goto('/')
  await page.getByRole('link', { name: 'Start' }).click()
  const form = page.getByRole('form', { name: 'Name and address' })
  await form.getByLabel('First and last name').fill(ERIKA.name)
  await form.getByLabel('Phone').fill('  ') // spaces are nothing
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(form.getByText('This is missing.')).toHaveCount(4)
  await expect(form.getByLabel('Street and number')).toBeFocused()
  expect(saved).toEqual([])

  await form.getByLabel('Street and number').fill(ERIKA.street)
  await expect(form.getByText('This is missing.')).toHaveCount(3)
  await form.getByLabel('Postal code and city').fill(ERIKA.city)
  await form.getByLabel('Email').fill(ERIKA.email)
  await form.getByLabel('Phone').fill(ERIKA.phone)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Your CV', level: 1 })).toBeVisible()
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Contact (done)' })).toBeVisible()
  expect(saved).toEqual([ERIKA])
})

test('if it can\'t be saved, the reason is there and my text stays', async ({ page }) => {
  await answerSetup(page)
  await page.route('**/api/contact', route => route.request().method() === 'GET'
    ? route.fulfill({ json: ERIKA })
    : route.fulfill({ status: 500, json: { detail: 'your me.toml can\'t be saved, the terminal says why' } }))
  await page.goto('/data/contact')
  const name = page.getByLabel('First and last name')
  await expect(name).toHaveValue(ERIKA.name)
  await name.fill('Erika Beispiel')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('alert')).toHaveText('Your me.toml can\'t be saved, the terminal says why.')
  await expect(name).toHaveValue('Erika Beispiel')
  await expect(page.getByRole('button', { name: 'Save' })).toBeEnabled()
})

test('with a broken file, the page says so and still has its fields', async ({ page }) => {
  await answerSetup(page, { contact: 'broken', me: 'broken' })
  await page.route('**/api/contact', route => route.fulfill({ status: 409, json: { detail: 'your me.toml can\'t be used, the terminal says why' } }))
  await page.goto('/')
  await expect(page.locator('[aria-current=step]')).toContainText('Your me.toml is broken. The terminal says why.')
  await page.getByRole('link', { name: 'Start' }).click()
  await expect(page.getByRole('alert')).toHaveText('Your me.toml can\'t be used, the terminal says why.')
  await expect(page.getByLabel('First and last name')).toHaveValue('')
})
