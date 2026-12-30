import { expect, test } from 'vitest'
import type { UsedSearch } from '../../app/types'
import { hasChanges, moveChanges, sortSkills, whySearchAgain } from '../../app/utils/profile'
import { PROFILE } from '../data'

const search = (parts: Partial<UsedSearch> = {}): UsedSearch => ({ search_terms: PROFILE.search_terms, where: 'Berlin', radius_km: 25, is_own: false, ...parts })

test('the badges have the order of my profile', () => {
  const found = ['Vue 3', 'TypeScript', 'Git']
  expect(sortSkills(found, ['Git', 'CSS', 'typescript', 'Vue 3'])).toEqual(['Git', 'typescript', 'Vue 3'])
  expect(sortSkills(found, ['Git'])).toEqual(['Git']) // I have removed the others
  expect(sortSkills(found)).toEqual(found) // no profile
})

test('my changes stay on top of a newer profile, and the rest of it is the newer one', () => {
  const mine = { ...PROFILE, skills: ['Git'] }
  const newer = { ...PROFILE, skills: ['Rust'], radius_km: 50, roles: [] }
  expect(hasChanges(PROFILE, mine)).toBe(true)
  expect(moveChanges(PROFILE, mine, newer)).toEqual({ ...newer, skills: ['Git'] })
  expect(moveChanges(PROFILE, PROFILE, newer)).toEqual(newer)
  expect(hasChanges(PROFILE, structuredClone(PROFILE))).toBe(false)
})

test('another search in my profile needs a new one, but not after my own words', () => {
  const now = { ...PROFILE, city: 'Kiel' }
  expect(whySearchAgain(PROFILE, now, search())).toBe('The jobs are still from the old search.')
  expect(whySearchAgain(PROFILE, now, search({ is_own: true }))).toBe('')
  expect(whySearchAgain(PROFILE, now, null)).toBe('')
  expect(whySearchAgain(PROFILE, { ...PROFILE, search_terms: [...PROFILE.search_terms].reverse() }, search())).toBe('') // the same words
})

test('only the first four job titles count for the search', () => {
  const four = { ...PROFILE, search_terms: ['A1', 'A2', 'A3', 'A4'] }
  const last = search({ search_terms: four.search_terms })
  expect(whySearchAgain(four, { ...four, search_terms: [...four.search_terms, 'A5'] }, last)).toBe('')
  expect(whySearchAgain(four, { ...four, search_terms: ['A5', ...four.search_terms] }, last)).toBe('The jobs are still from the old search.')
})

test('a new skill or another level needs a new search too, but no new order', () => {
  const why = 'Only a new search compares the jobs with your new skills and languages.'
  for (const is_own of [true, false]) {
    expect(whySearchAgain(PROFILE, { ...PROFILE, skills: [...PROFILE.skills, 'Rust'] }, search({ is_own }))).toBe(why)
    expect(whySearchAgain(PROFILE, { ...PROFILE, languages: [{ language: 'Englisch', level: 'C1' }] }, search({ is_own }))).toBe(why)
    expect(whySearchAgain(PROFILE, { ...PROFILE, skills: ['Git', 'Vue 3'] }, search({ is_own }))).toBe('')
  }
})
