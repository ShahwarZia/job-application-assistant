import { expect, test } from 'vitest'
import type { Career, Place, SavedFact } from '../../app/types'
import { eachOnce, placeLabel, placesOf, withFact } from '../../app/utils/facts'

const work = (employer: string): Place => ({ kind: 'work', employer })
const other = (kind: 'own_project' | 'education' | 'about_me'): Place => ({ kind, employer: '' })
const fact = (id: string, place: Place, text = id): SavedFact => ({ id, text, place })
const career = (...jobs: [title: string, place: string][]): Career =>
  ({ stations: jobs.map(([title, place]) => ({ kind: 'work', title, place, time: '', lines: [] })) })
const labels = (facts: SavedFact[], jobs: Career | null) => placesOf(facts, jobs).map(placeLabel)
const OTHERS = ['Own projects', 'Education', 'About you']

test('without facts and without a career, there are the three places that everybody has', () => {
  expect(labels([], null)).toEqual(OTHERS)
})

test('an employer without a fact comes from the career, and each one is there once', () => {
  const facts = [fact('F1', work('Muster GmbH')), fact('F2', other('education')), fact('F3', work('Muster GmbH'))]
  expect(labels(facts, career(['Entwicklerin', 'Beispiel AG'], ['Testerin', 'Beispiel AG']))).toEqual(['Muster GmbH', 'Beispiel AG', ...OTHERS])
})

test('a job without a company has its title, and other stations are no employers', () => {
  const jobs = career(['Freelancer', ''])
  jobs.stations.push({ kind: 'education', title: 'B.Sc.', place: 'Muster Hochschule', time: '', lines: [] })
  expect(labels([], jobs)).toEqual(['Freelancer', ...OTHERS])
})

test('an employer keeps the name from my facts, also if the CV writes the legal form or the city', () => {
  expect(labels([fact('F1', work('muster web'))], career(['A', 'Muster Web GmbH, Berlin'], ['B', 'Muster Webdesign GmbH']))).toEqual(['muster web', 'Muster Webdesign GmbH', ...OTHERS])
  expect(labels([fact('F1', work('Beispiel'))], career(['A', 'Beispiel Agentur']))).toEqual(['Beispiel', 'Beispiel Agentur', ...OTHERS]) // "Ag" is no legal form here
  expect(labels([fact('F1', work('Muster e.V.'))], career(['A', 'Muster']))).toEqual(['Muster e.V.', ...OTHERS])
})

test('a changed fact stays where it is, and one with another place comes last', () => {
  const facts = [fact('F1', work('A')), fact('F2', work('A')), fact('F3', other('education'))]
  expect(withFact(facts, fact('F1', work('A'), 'new')).map(one => one.text)).toEqual(['new', 'F2', 'F3'])
  expect(withFact(facts, fact('F1', other('education'))).map(one => one.id)).toEqual(['F2', 'F3', 'F1'])
  expect(withFact(facts, fact('F4', work('A'))).map(one => one.id)).toEqual(['F1', 'F2', 'F3', 'F4'])
})

test('two employers are two places, although their kind is the same', () => {
  expect(eachOnce([work('A'), work('B'), work('A'), other('about_me')])).toEqual([work('A'), work('B'), other('about_me')])
})
