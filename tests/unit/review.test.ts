import { expect, test } from 'vitest'
import { factsByPlace, placeName, toFields, wrongWords } from '../../app/utils/review'
import type { Letter } from '../../app/types'
import { letter } from '../answers'

const work = (employer: string) => ({ kind: 'work' as const, employer })
const FACTS: Letter['facts'] = {
  F1: { text: 'eins', place: work('Muster GmbH') },
  F2: { text: 'zwei', place: { kind: 'education', employer: '' } },
  F3: { text: 'drei', place: work('Muster GmbH') },
  T1: { text: 'vier', place: { kind: 'typed', employer: '' } },
  L1: { text: 'fünf', place: null },
}

test('the heading comes first, and only the first line of the subject is bold', () => {
  const fields = toFields(letter('1', { kind: 'review' }, { recipient: ['Muster GmbH', '10179 Berlin'], subject: ['Bewerbung', 'Ihre Anzeige', 'Nummer 1'] }))
  expect(fields.map(({ kind, text }) => [kind, text])).toEqual([
    ['recipient', 'Muster GmbH\n10179 Berlin'],
    ['subject', 'Bewerbung'],
    ['reference', 'Ihre Anzeige\nNummer 1'],
    ['text', 'Sehr geehrte Damen und Herren,'],
  ])
})

test('the facts of one place stand together, and what you have typed has its own name', () => {
  expect(factsByPlace(['F1', 'F2', 'F3', 'T1', 'gone'], FACTS)).toEqual([
    { name: 'Muster GmbH', facts: [{ id: 'F1', text: 'eins' }, { id: 'F3', text: 'drei' }] },
    { name: 'Education', facts: [{ id: 'F2', text: 'zwei' }] },
    { name: 'Typed by you', facts: [{ id: 'T1', text: 'vier' }] },
  ])
  expect(placeName(FACTS.L1!)).toBe('Languages')
})

test('a problem without words is about the whole paragraph', () => {
  const problem = (words: string) => ({ words, reason: '', typed: false })
  expect(wrongWords({ text: 'Seit 2014 dabei.', facts: [], problems: [problem('2014'), problem('')] })).toEqual(['2014', 'Seit 2014 dabei.'])
})
