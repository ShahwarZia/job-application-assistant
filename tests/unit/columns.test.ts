import { expect, test } from 'vitest'
import { languageGap, toColumns, whoseTurn } from '../../app/utils/columns'
import type { FoundJob } from '../../app/types'
import { job, letter, writing } from '../answers'

const english = (verdict: 'ok' | 'gap' | 'unclear', optional = false): FoundJob['languages'] =>
  [{ language: 'English', required_level: 'C2', optional, verdict }]

test('a job with a letter is not in "Found" any more, whatever happens to the letter', () => {
  const jobs = ['1', '2', '3', '4'].map(ref => job(ref))
  const letters = [letter('1', writing()), letter('2', { kind: 'exported' }), letter('3', { kind: 'stopped' })]
  expect(toColumns(jobs, letters).found.map(({ ref }) => ref)).toEqual(['4'])
})

test('a hidden job is not in "Found"', () => {
  expect(toColumns([job('1', { is_hidden: true }), job('2')], []).found.map(({ ref }) => ref)).toEqual(['2'])
})

test('jobs that ask for better language skills come last, the others keep their order', () => {
  const jobs = [job('1', { languages: english('gap') }), job('2'), job('3', { languages: english('ok') })]
  expect(toColumns(jobs, []).found.map(({ ref }) => ref)).toEqual(['2', '3', '1'])
})

test('only a language that the job really needs is a gap', () => {
  expect(languageGap(job('1', { languages: english('gap') }))).toBe('English')
  expect(languageGap(job('1', { languages: english('gap', true) }))).toBeUndefined()
  expect(languageGap(job('1', { languages: english('unclear') }))).toBeUndefined()
})

test('"Being written" starts with the letter that is written now, then comes the queue', () => {
  const letters = [letter('1', { kind: 'queued', before: 2 }), letter('2', { kind: 'queued', before: 1 }), letter('3', writing())]
  expect(toColumns([], letters).writing.map(one => one.run_id)).toEqual(['3', '2', '1'])
})

test('"Needs you" starts with the letters to review', () => {
  const letters = [
    letter('1', { kind: 'stopped' }),
    letter('2', { kind: 'failed', failed_step: 'draft', reason: null }),
    letter('3', { kind: 'review' }),
  ]
  expect(toColumns([], letters).you.map(one => one.run_id)).toEqual(['3', '1', '2'])
})

test('it is your turn at a letter first, then at a new job', () => {
  expect(whoseTurn(toColumns([job('1')], [letter('2', { kind: 'review' })]))).toBe('you')
  expect(whoseTurn(toColumns([job('1')], [letter('2', writing())]))).toBe('found')
  expect(whoseTurn(toColumns([], [letter('2', { kind: 'exported' })]))).toBeNull()
})
