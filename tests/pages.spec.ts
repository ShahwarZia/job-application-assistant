import { expect, test } from '@playwright/test'

test('the four pages open from the menu or the bar', async ({ page }) => {
  await page.goto('/')
  const menu = page.getByRole('navigation', { name: 'Main' }) // only one of the two is visible
  for (const [link, heading] of [['Jobs', 'Jobs'], ['Letters', 'Letters'], ['My data', 'My data'], ['Home', 'Everything is ready']] as const) {
    await menu.getByRole('link', { name: link }).click()
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    await expect(menu.getByRole('link', { name: link })).toHaveAttribute('aria-current', 'page')
  }
})

test('the bar takes the place of the menu on a phone', async ({ page, isMobile }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Home' })).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Hide menu' })).toBeVisible({ visible: !isMobile })
})

test('the small menu is still small after a reload', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone has no menu on the left')
  await page.goto('/')
  await page.getByRole('button', { name: 'Hide menu' }).click()
  await expect(page.getByRole('button', { name: 'Show menu' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Show menu' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Hide menu' })).toHaveCount(0)
})

test('the menu says that this is the demo', async ({ page, isMobile }) => {
  await page.goto('/')
  const text = isMobile ? 'Demo' : 'Demo: fictional person, recorded letters from a small AI model'
  await expect(page.getByText(text, { exact: true }).filter({ visible: true })).toBeVisible()
})

test('nothing bounces at the edges of the page', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveCSS('overscroll-behavior', 'none')
})

test('the browser tab has a name and the page has a language', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Application assistant')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})
