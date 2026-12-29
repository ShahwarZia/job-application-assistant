import { expect, test } from 'vitest'
import { radiusSteps, searchText, whatIsMissing, whenText } from '../../app/utils/search'

test('a search is one line, with "or" before the last word', () => {
  const text = (...search_terms: string[]) => searchText({ search_terms, where: 'Kiel', radius_km: 25 })
  expect(text('Vue')).toBe('Vue within 25 km of Kiel')
  expect(text('Vue', 'Python')).toBe('Vue or Python within 25 km of Kiel')
  expect(text('Vue', 'TypeScript', 'Python')).toBe('Vue, TypeScript or Python within 25 km of Kiel')
  expect(searchText({ search_terms: ['Vue'], where: 'Kiel', radius_km: 0 })).toBe('Vue in Kiel')
})

test('a distance that is not one of the steps can be chosen too', () => {
  expect(radiusSteps(25).map(({ value }) => value)).toEqual([0, 10, 25, 50, 75, 100])
  expect(radiusSteps(30).map(({ value }) => value)).toEqual([0, 10, 25, 30, 50, 75, 100])
})

test('a search that the API would refuse says what is missing', () => {
  expect(whatIsMissing(['Vue'], 'Kiel')).toBeUndefined()
  expect(whatIsMissing([], '')?.field).toBe('words')
  expect(whatIsMissing(['Vue', 'C'], 'Kiel')?.text).toBe('Each word needs at least two letters.')
  expect(whatIsMissing(['Vue'], ' K ')?.field).toBe('place')
})

test('the day of a search counts from midnight and not in hours', () => {
  const now = new Date(2026, 11, 27, 8, 24)
  const when = (...parts: [number, number, number, number, number]) => whenText(new Date(...parts).toISOString(), now)
  expect(when(2026, 11, 27, 0, 5)).toBe('today at 00:05')
  expect(when(2026, 11, 26, 23, 55)).toBe('yesterday at 23:55')
  expect(when(2026, 11, 24, 8, 0)).toBe('on 24 December')
  expect(when(2025, 11, 24, 8, 0)).toBe('on 24 December 2025')
})
