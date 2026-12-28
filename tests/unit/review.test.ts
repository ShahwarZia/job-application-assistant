import { expect, test } from 'vitest'
import { countPieces, difference, factsByPlace, placeName, toFields, toParts, unsavedText, wrongWords } from '../../app/utils/review'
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

const LETTER = letter('1', { kind: 'review' }, {
  recipient: ['Muster GmbH', '10179 Berlin'], subject: ['Bewerbung', 'Ihre Anzeige'],
  paragraphs: ['Guten Tag,', 'eins', 'zwei'].map(text => ({ text, facts: [], problems: [] })),
})
/** The fields after you have typed. The number is the place of the field. */
const typed = (texts: Record<number, string>) => toFields(LETTER).map((field, index) => ({ ...field, text: texts[index] ?? field.text }))
const sent = (texts: Record<number, string>) => difference(toParts(typed(texts)), toParts(toFields(LETTER)))

test('only what is different is sent', () => {
  expect(sent({})).toBeNull()
  expect(sent({ 0: 'Muster AG\n\n 10179 Berlin ' })).toEqual({ recipient: ['Muster AG', '10179 Berlin'] })
  expect(sent({ 2: 'Neu' })).toEqual({ subject: ['Bewerbung', 'Neu'] })
  expect(sent({ 4: 'neu' })).toEqual({ text: 'Guten Tag,\n\nneu\n\nzwei' })
  expect(sent({ 4: ' eins\n' }), 'spaces at the ends are no change').toBeNull()
})

test('an empty text or subject is never sent, but the address can be empty', () => {
  expect(sent({ 3: '', 4: ' ', 5: '\n' })).toBeNull()
  expect(sent({ 1: '', 2: '' })).toBeNull()
  expect(sent({ 0: '' })).toEqual({ recipient: [] })
})

test('an empty line makes two paragraphs, and an empty field none', () => {
  expect(sent({ 3: 'Hallo!', 4: 'a\n \nb', 5: '' })).toEqual({ text: 'Hallo!\n\na\n\nb' })
  expect(countPieces(typed({ 4: 'a\n\n\nb\nc', 5: '' }))).toEqual([0, 0, 0, 1, 2, 0])
})

test('only the fields that you have changed are lost', () => {
  expect(unsavedText(typed({}), LETTER)).toBe('')
  expect(unsavedText(typed({ 1: 'Neuer Betreff', 4: '', 5: 'drei' }), LETTER)).toBe('Neuer Betreff\n\ndrei')
})
