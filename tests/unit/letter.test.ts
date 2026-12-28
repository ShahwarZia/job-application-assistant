import { expect, test } from 'vitest'
import { clock, countProblems, stepText, toCard, whyInDetail, whyItStopped } from '../../app/utils/letter'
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
