import { expect, test } from 'vitest'
import { stepOf, toColumns, whoseTurn } from '../../app/utils/columns'
import { job, letter, writing } from '../answers'

test('a job with a letter is not in "Found" any more, whatever happens to the letter', () => {
  const jobs = ['1', '2', '3', '4'].map(ref => job(ref))
  const letters = [letter('1', writing()), letter('2', { kind: 'exported' }), letter('3', { kind: 'stopped' })]
  expect(toColumns(jobs, letters).found.map(({ ref }) => ref)).toEqual(['4'])
})

test('a letter that has failed or stopped needs you, as one to review', () => {
  const kinds = [writing(), { kind: 'queued', before: 1 }, { kind: 'review' }, { kind: 'stopped' }, { kind: 'failed', failed_step: 'draft', reason: null }, { kind: 'exported' }] as const
  expect(kinds.map(state => stepOf(letter('1', state)))).toEqual(['writing', 'writing', 'you', 'you', 'you', 'approved'])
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
