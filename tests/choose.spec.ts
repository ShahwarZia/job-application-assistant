import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { DraftProfile, Station } from '../app/types'
import { answerData, CAREER, draftOf, PROFILE } from './data'
import { answerSetup } from './setup'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const group = (page: Page, name: string) => page.getByRole('region', { name })
const JOB: Station = { kind: 'work', title: 'Softwareentwicklerin', place: 'Muster Praxissoftware GmbH', time: '03/2021 – heute', lines: ['Kalender für Arztpraxen (Vue 3, TypeScript)'] }

/** Goes through the first two steps. The AI answers with `draft`. */
async function readCv(page: Page, draft: DraftProfile) {
  let asked = 0
  await page.route('**/api/profile/cv', route => route.fulfill({ json: [{ text: 'Vue 3', hidden: false }] }))
  await page.route('**/api/profile/draft', (route) => {
    asked++
    return route.fulfill({ json: draft })
  })
  await page.goto('/data/cv')
  await page.locator('input[type=file]').setInputFiles({ name: 'cv.md', mimeType: 'text/markdown', buffer: Buffer.from('Vue 3') })
  await button(page, 'Send this text to the AI').click()
  await expect(page.getByRole('heading', { name: 'What the AI has found' })).toBeFocused()
  return () => asked
}

test('I choose what is new and what is gone, and only that changes', async ({ page }) => {
  await answerSetup(page)
  const data = await answerData(page, { profile: PROFILE, career: CAREER })
  await readCv(page, draftOf({
    new: { skills: ['Rust', 'Java'], languages: [{ language: 'Englisch', level: 'C1' }] },
    gone: { skills: ['Git', 'HTML'], languages: [{ language: 'Englisch', level: 'B2' }] },
    left_out: [{ field: 'skills', value: 'Cobol', reason: 'not in the CV' }],
    career: { career: CAREER, new: [JOB], gone: [CAREER.stations[0]!, CAREER.stations[2]!], left_out: [] },
  }))
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(7)
  await expect(group(page, 'Skills')).toContainText('Not in your new CV. Keep it?')
  await expect(group(page, 'Languages').getByRole('listitem')).toHaveText('Englisch, C1instead of: B2')
  const job = group(page, 'For the interview').getByRole('listitem').first()
  await expect(job).toContainText('instead of: Muster Praxissoftware GmbH, 03/2021 – 06/2026')
  // Otherwise it looks as if the interview asks only about the new ones.
  await expect(group(page, 'For the interview').getByText('Already in your data')).toHaveText('Already in your data and not changed: B.Sc. Medieninformatik, Rezepte-App.')
  await expect(job).toContainText('no longer there:Suche nach Patienten (PostgreSQL)') // the calendar is in both
  await page.getByText('1 entry of the AI left out').click()
  await expect(page.getByText('Cobol: not in the CV')).toBeVisible()

  for (const skill of ['Java', 'HTML']) await group(page, 'Skills').getByText(skill).click()
  await page.getByRole('checkbox', { name: /Rechnungsleser/ }).focus()
  await page.keyboard.press('Space')
  await button(page, 'Save').click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'My data', level: 1 })).toBeVisible()
  expect(data.profile).toEqual({
    ...PROFILE, skills: [...PROFILE.skills.filter(skill => skill !== 'HTML'), 'Rust'],
    languages: [{ language: 'Deutsch', level: 'Muttersprache' }, { language: 'Englisch', level: 'C1' }],
  })
  expect(data.career).toEqual({ stations: [JOB, CAREER.stations[1], CAREER.stations[3]] })
  await page.goto('/data/cv')
  await expect(page.getByRole('heading', { name: 'Your CV' })).toBeVisible() // the old text is gone
})

test('what I have changed in another window meanwhile stays', async ({ page }) => {
  await answerSetup(page)
  const data = await answerData(page, { profile: PROFILE, career: CAREER })
  await readCv(page, draftOf({ new: { skills: ['Rust', 'Go'] } }))
  data.profile = { ...PROFILE, radius_km: 50, skills: ['rust', 'Vue 3'] }
  await button(page, 'Save').click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  expect(data.profile).toEqual({ ...PROFILE, radius_km: 50, skills: ['rust', 'Vue 3', 'Go'] })
  expect(data.career).toEqual(CAREER) // the AI gave none, so mine stays
})

test('the limits count for my data as it is now', async ({ page }) => {
  await answerSetup(page)
  const data = await answerData(page, { profile: PROFILE, career: CAREER })
  const asked = await readCv(page, draftOf({ new: { skills: ['Rust', 'Go'] } }))
  const skills = Array.from({ length: 39 }, (_, i) => `Skill ${i}`)
  data.profile = { ...PROFILE, skills }
  await button(page, 'Save').click()
  await expect(page.getByRole('alert')).toHaveText('41 skills are too many, 40 fit. Take away some.')
  await expect(button(page, 'Save')).toBeDisabled()
  expect(data.profile.skills).toEqual(skills)

  // After a look at another page, my choices are still there, and the numbers are up to date.
  await group(page, 'Skills').getByText('Go').click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  data.profile = { ...PROFILE, skills: [...skills, 'One more'] }
  await page.getByRole('link', { name: 'My data' }).first().click()
  await expect(page.getByRole('heading', { name: 'My data', level: 1 })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('alert')).toHaveText('41 skills are too many, 40 fit. Take away some.')
  await expect(page.getByRole('checkbox', { name: 'Go' })).not.toBeChecked()
  expect(asked()).toBe(1)
})

test('if the second file can\'t be saved, "Save" works again and nothing is there twice', async ({ page }) => {
  await answerSetup(page)
  const data = await answerData(page, { profile: PROFILE, career: CAREER })
  data.fails = 'career'
  await readCv(page, draftOf({ new: { skills: ['Rust'] }, career: { career: CAREER, new: [JOB], gone: [CAREER.stations[0]!], left_out: [] } }))
  await button(page, 'Save').click()
  await expect(page.getByRole('alert')).toHaveText('Your career can\'t be saved, the terminal says why.')
  data.fails = ''
  await button(page, 'Save').click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  expect(data.profile!.skills).toEqual([...PROFILE.skills, 'Rust'])
  expect(data.career!.stations).toEqual([JOB, ...CAREER.stations.slice(1)])
})

test('a new user gets everything to choose, and Home shows the next step', async ({ page }) => {
  const setup = await answerSetup(page, { profile: 'missing', me: 'missing' })
  const data = await answerData(page, { profile: null, career: null })
  await readCv(page, draftOf({
    profile: { ...PROFILE, city: null, search_terms: ['A1', 'A2', 'A3', 'A4', 'A5'] }, career: { career: CAREER, new: [], gone: [], left_out: [] },
  }))
  await expect(group(page, 'For the interview').getByRole('listitem')).toHaveCount(4)
  await expect(page.getByText('Not in your new CV')).toHaveCount(0)
  await expect(page.getByText('Already in your data')).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveText('The search needs a city.')
  await page.getByLabel('In which city do you search?').fill('Kiel')
  await expect(page.getByRole('alert')).toHaveCount(0)

  const titles = group(page, 'Job titles to search for')
  await expect(titles).toContainText('The app searches for the first four. You can sort them on My data.')
  await titles.getByText('A5').click()
  await expect(titles).not.toContainText('The app searches')
  for (const title of ['A1', 'A2', 'A3', 'A4']) await titles.getByText(title).click()
  await expect(page.getByRole('alert')).toHaveText('The search needs at least one job title.')
  await titles.getByText('A2').click()
  setup.profile = 'missing'
  await button(page, 'Save').click()
  await expect(page.getByRole('heading', { name: 'Three steps, then your first jobs' })).toBeVisible()
  expect(data.profile).toEqual({ ...PROFILE, city: 'Kiel', search_terms: ['A2'] })
  expect(data.career).toEqual(CAREER)
})

test('with a profile but no career, only the career is new. Without a good answer for it, the page says so', async ({ page }) => {
  await answerSetup(page)
  const data = await answerData(page, { profile: PROFILE, career: null })
  await readCv(page, draftOf({ career: { career: CAREER, new: [], gone: [], left_out: [] } }))
  await expect(page.getByRole('checkbox')).toHaveCount(4)
  await button(page, 'Save').click()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  expect(data).toMatchObject({ profile: PROFILE, career: CAREER })

  await readCv(page, draftOf())
  await expect(page.getByText('There is nothing new in this CV. Your data stays as it is.')).toBeVisible()
  await expect(page.getByText('The part for the interview is missing')).toBeVisible()
  await expect(group(page, 'For the interview')).toHaveCount(0)
  await page.getByRole('link', { name: 'Back to my data' }).click()
  await expect(page.getByRole('heading', { name: 'My data', level: 1 })).toBeVisible()
})

test('if no job in the CV is new, the page still names those that are saved', async ({ page }) => {
  await answerSetup(page)
  await answerData(page, { profile: PROFILE, career: CAREER })
  await readCv(page, draftOf({ career: { career: CAREER, new: [], gone: [], left_out: [] } }))
  await expect(page.getByText('There is nothing new in this CV. Your data stays as it is.')).toBeVisible()
  await expect(group(page, 'For the interview')).toHaveText('For the interviewAlready in your data and not changed: Muster Praxissoftware GmbH, B.Sc. Medieninformatik, Rechnungsleser, Rezepte-App.')
  await expect(page.getByRole('link', { name: 'Back to my data' })).toBeVisible()
})

test('if the app doesn\'t know what is saved, it asks no AI', async ({ page }) => {
  await answerSetup(page)
  await answerData(page, { profile: PROFILE, career: CAREER })
  await page.route('**/api/career', route => route.fulfill({ status: 500, json: { detail: 'the career gives no answer' } }))
  let asked = false
  await page.route('**/api/profile/cv', route => route.fulfill({ json: [{ text: 'Vue 3', hidden: false }] }))
  await page.route('**/api/profile/draft', (route) => {
    asked = true
    return route.fulfill({ json: draftOf() })
  })
  await page.goto('/data/cv')
  await page.locator('input[type=file]').setInputFiles({ name: 'cv.md', mimeType: 'text/markdown', buffer: Buffer.from('Vue 3') })
  await button(page, 'Send this text to the AI').click()
  await expect(page.getByRole('alert')).toHaveText('The career gives no answer.')
  expect(asked).toBe(false)
})

test('a long list makes only its own part of the page longer', async ({ page, isMobile }) => {
  test.skip(isMobile, 'on a phone the whole page scrolls')
  await answerSetup(page)
  await answerData(page, { profile: PROFILE, career: CAREER })
  await readCv(page, draftOf({ new: { education: Array.from({ length: 60 }, (_, i) => `Degree ${i}`) } }))
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0)
})
