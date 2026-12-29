import { expect, test } from 'vitest'
import { clock, countProblems, dayOf, findLetters, stepText, toCard, whyInDetail, whyItStopped } from '../../app/utils/letter'
import type { LetterState } from '../../app/types'
import { letter } from '../answers'

type Step = Extract<LetterState, { kind: 'writing' }>['step']
const texts = (step: Step) => stepText({ kind: 'writing', since: '', step })

test('each step has its words', () => {
  expect(texts(null).long).toBe('The model is writing it.')
  expect(texts({ kind: 'corrects', version: 1, problems: ['x'] }).long).toBe('The check found 1 problem.\nThe model is correcting it.')
  expect(texts({ kind: 'corrects', version: 1, problems: ['x', 'y'] }).short).toBe('Found 2 problems, correcting them')
  expect(texts({ kind: 'no_answer', model: 'a', reason: '', next_model: 'b' }).long).toBe('a gave no answer.\nNow b is asked.')
  expect(texts({ kind: 'no_answer', model: 'a', reason: '', next_model: null }).long).toBe('a gave no answer.')
  expect(stepText({ kind: 'queued', before: 2 }).short).toBe('Waits for 2 letters before it')
})

test('a letter that has stopped says why', () => {
  expect(whyItStopped({ kind: 'review' })).toBe('')
  expect(whyInDetail({ kind: 'stopped' })).toBe('The app was closed while it was written')
  expect(whyInDetail({ kind: 'failed', failed_step: 'draft', reason: 'HTTP 503' })).toBe('No model gave an answer: HTTP 503')
  expect(whyInDetail({ kind: 'failed', failed_step: 'export', reason: null })).toBe('The PDF could not be made')
})

test('the problems of the paragraphs and of the whole letter count together', () => {
  const mark = { words: 'x', reason: '', typed: false }
  expect(countProblems(letter('1', { kind: 'review' }))).toBe('no problems found')
  expect(countProblems(letter('1', { kind: 'review' }, { problems: ['two pages'], paragraphs: [{ text: 'x', facts: [], problems: [mark] }] }))).toBe('2 problems found')
})

test('the clock shows minutes and seconds, and never a time before the start', () => {
  const start = Date.parse('2026-12-01T10:00:00Z')
  expect(clock('2026-12-01T10:00:00Z', start + 110_900)).toBe('1:50')
  expect(clock('2026-12-01T10:00:00Z', start + 3_605_000)).toBe('60:05')
  expect(clock('2026-12-01T10:00:00Z', start - 5000)).toBe('0:00')
})

test('an old letter without a job still has a card', () => {
  expect(toCard(letter('1', { kind: 'stopped' }, { job: null }))).toMatchObject({ id: '1', title: 'Unknown job', employer: '' })
})

test('a day has its year only if it isn\'t this one', () => {
  const now = new Date('2026-12-28T12:00:00Z')
  expect(dayOf('2026-12-27T12:00:00Z', now)).toBe('27 December')
  expect(dayOf('2025-12-27T12:00:00Z', now)).toBe('27 December 2025')
})

test('a search finds the words in the job and the company, in any order', () => {
  const one = (id: string, title: string, employer: string) => letter(id, { kind: 'review' }, { job: { ref: id, title: `${title} (m/w/d)`, short_title: title, employer, link: '' } })
  const letters = [one('1', 'Frontend Entwickler Vue', 'Muster Bürgerportal GmbH'), one('2', 'Python Entwickler', 'Muster AG'), letter('3', { kind: 'review' }, { job: null })]
  const found = (wanted: string) => findLetters(letters, wanted).map(({ run_id }) => run_id)
  expect(found(' ')).toEqual(['1', '2', '3'])
  expect(found('bürger')).toEqual(['1'])
  expect(found('  muster ENTWICKLER ')).toEqual(['1', '2'])
  expect(found('muster vue')).toEqual(['1'])
  expect(found('muster vue java')).toEqual([])
  expect(found('undefined'), 'a letter without its job').toEqual([])
})
