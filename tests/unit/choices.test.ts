import { expect, test } from 'vitest'
import type { Station } from '../../app/types'
import { afterChoices, choicesOf, chosen, entryText, leftOutText, lostLines, unchangedStations, whyNotSaved } from '../../app/utils/choices'
import { CAREER, draftOf, PROFILE } from '../data'

const BOTH = { profile: true, career: true }
const role = (end_year: number | null, start_year: number | null = 2021, title = 'Dev') => ({ title, start_year, end_year })
const station = (parts: Partial<Station>): Station => ({ kind: 'work', title: 'Dev', place: '', time: '', lines: [], ...parts })

test('a job with another end takes the place of its old form, in one row', () => {
  const [choice, ...others] = choicesOf(draftOf({ new: { roles: [role(2026)] }, gone: { roles: [role(null)] } }), BOTH)
  expect(others).toEqual([])
  expect(choice).toMatchObject({ entry: role(2026), old: role(null), taken: true })
  const saved = [role(2020, 2018), role(null)]
  expect(chosen(saved, [choice!])).toEqual([role(2020, 2018), role(2026)])
  expect(chosen(saved, [{ ...choice!, taken: false }])).toEqual(saved)
})

test('the same title is only the same job if the start is the same, or missing', () => {
  const pairs = (entry: ReturnType<typeof role>, ...gone: ReturnType<typeof role>[]) =>
    choicesOf(draftOf({ new: { roles: [entry] }, gone: { roles: gone } }), BOTH).map(choice => [choice.entry, choice.old ?? null])
  expect(pairs(role(2026), role(2020, 2018))).toEqual([[role(2026), null], [role(2020, 2018), null]])
  expect(pairs(role(null, null), role(null))).toEqual([[role(null, null), role(null)]])
  expect(pairs(role(2026), role(null, null), role(null))[0]).toEqual([role(2026), role(null)]) // the exact one, not the first one
})

test('what is missing in the new CV stays, until I take away its tick', () => {
  const [choice] = choicesOf(draftOf({ gone: { skills: ['HTML'] } }), BOTH)
  expect(choice).toEqual({ list: 'skills', entry: 'HTML', isGone: true, taken: true })
  expect(chosen(PROFILE.skills, [choice!])).toEqual(PROFILE.skills)
  expect(chosen(PROFILE.skills, [{ ...choice!, taken: false }])).toEqual(PROFILE.skills.filter(skill => skill !== 'HTML'))
})

test('without a file, everything in the answer is new, for each of the two on its own', () => {
  const draft = draftOf({ career: { career: CAREER, new: [], gone: [], left_out: [] } })
  const lists = (has: typeof BOTH) => [...new Set(choicesOf(draft, has).map(choice => choice.list))]
  expect(lists(BOTH)).toEqual([])
  expect(lists({ profile: true, career: false })).toEqual(['stations'])
  expect(lists({ profile: false, career: true })).toEqual(['search_terms', 'skills', 'roles', 'education', 'languages'])
  const { stations, ...entries } = afterChoices({ profile: null, career: null }, choicesOf(draft, { profile: false, career: false }))
  expect({ ...PROFILE, ...entries }).toEqual(PROFILE)
  expect(stations).toEqual(CAREER.stations)
})

test('what I have changed meanwhile stays, and nothing comes in twice', () => {
  const choices = choicesOf(draftOf({ new: { skills: ['Rust', 'Go'], languages: [{ language: 'Englisch', level: 'C1' }] }, gone: { languages: [{ language: 'Englisch', level: 'B2' }] } }), BOTH)
  const now = { profile: { ...PROFILE, skills: ['rust', 'Vue 3'], languages: [{ language: 'Englisch', level: 'gut' }] }, career: null }
  const lists = afterChoices(now, choices)
  expect(lists.skills).toEqual(['rust', 'Vue 3', 'Go'])
  expect(lists.languages).toEqual([{ language: 'Englisch', level: 'C1' }])
})

test('the same choices a second time change nothing', () => {
  const choices = choicesOf(draftOf({ new: { skills: ['Rust'], roles: [role(2026), role(2020, 2018)] }, gone: { skills: ['HTML'], roles: [role(null)] } }), BOTH)
  choices.find(choice => choice.isGone)!.taken = false
  const profile = { ...PROFILE, roles: [role(null)] }
  const once = afterChoices({ profile, career: null }, choices)
  expect(once.roles).toEqual([role(2026), role(2020, 2018)])
  expect(afterChoices({ profile: { ...profile, ...once }, career: null }, choices)).toEqual(once)
})

test('a saved job is unchanged if I am not asked about it, and without a file there is none', () => {
  const [work, education, reader, recipes] = CAREER.stations as [Station, Station, Station, Station]
  const newer = { ...work, time: '03/2021 – heute' }
  const choices = choicesOf(draftOf({ career: { career: CAREER, new: [newer], gone: [work, recipes], left_out: [] } }), BOTH)
  expect(unchangedStations(CAREER, choices)).toEqual([education, reader])
  // Another window has saved the new form meanwhile.
  expect(unchangedStations({ stations: [newer, education] }, choices)).toEqual([education])
  expect(unchangedStations(null, choices)).toEqual([])
})

test('the limits count for all that is saved afterwards', () => {
  const lists = afterChoices({ profile: { ...PROFILE, skills: Array.from({ length: 40 }, (_, i) => `S${i}`) }, career: null }, [])
  expect(whyNotSaved(lists, 'Berlin')).toBe('')
  expect(whyNotSaved({ ...lists, skills: [...lists.skills, 'Rust'] }, 'Berlin')).toBe('41 skills are too many, 40 fit. Take away some.')
  expect(whyNotSaved({ ...lists, search_terms: [] }, 'Berlin')).toBe('The search needs at least one job title.')
  expect(whyNotSaved(lists, ' ')).toBe('The search needs a city.')
})

test('an entry as text', () => {
  expect([role(null), role(2021), role(2024, null), role(null, null)].map(one => entryText(one).note)).toEqual(['2021 to today', '2021', 'to 2024', ''])
  expect(entryText(station({ place: 'Muster GmbH', time: '2021' })).note).toBe('Muster GmbH, 2021')
  const old = station({ lines: ['Kalender – mit Vue', 'Suche'] })
  expect(lostLines({ list: 'stations', entry: station({ lines: ['Kalender - mit Vue'] }), old, taken: true })).toEqual(['Suche'])
  expect(leftOutText({ field: 'skills', value: 'Java', reason: 'not in the CV' })).toBe('Java: not in the CV')
  expect(leftOutText({ field: 'lines', value: null, reason: 'looks like contact details' })).toBe('One of the entries for the interview: looks like contact details')
})
