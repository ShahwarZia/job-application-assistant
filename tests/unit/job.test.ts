import { expect, test } from 'vitest'
import { askText, gapText, jobNote, placeText, wantedJobs } from '../../app/utils/job'
import type { FoundJob } from '../../app/types'
import { job } from '../answers'

type Language = FoundJob['languages'][number]
const english = (parts: Partial<Language> = {}): Language => ({ language: 'English', required_level: 'C2', optional: false, verdict: 'gap', ...parts })
const german = english({ language: 'German', required_level: 'C1' })

test('hidden jobs are left out, those with a language gap come last, the others keep their order', () => {
  const jobs = [job('1', { languages: [english()] }), job('2'), job('3', { is_hidden: true }), job('4', { languages: [english({ verdict: 'ok' })] })]
  expect(wantedJobs(jobs).map(({ ref }) => ref)).toEqual(['2', '4', '1'])
  expect(wantedJobs(jobs, true).map(({ ref }) => ref)).toEqual(['2', '4'])
})

test('only a language that the job really needs is a gap', () => {
  expect(gapText(job('1', { languages: [english()] }))).toBe('asks for English C2')
  expect(gapText(job('1', { languages: [english({ optional: true })] }))).toBe('')
  expect(gapText(job('1', { languages: [english({ verdict: 'unclear' })] }))).toBe('')
})

test('the gap names all languages, also one without a level', () => {
  expect(gapText(job('1', { languages: [german, english()] }))).toBe('asks for German C1 and English C2')
  expect(gapText(job('1', { languages: [english({ required_level: null })] }))).toBe('asks for better English')
})

test('the note says how well the job fits, and the place can have no city', () => {
  expect(jobNote(job('1'))).toBe('Muster GmbH, 2 of your skills')
  expect(jobNote(job('1', { skill_hits: [] }))).toBe('Muster GmbH, none of your skills')
  expect(jobNote(job('1', { languages: [english()] }))).toBe('Muster GmbH, asks for English C2')
  expect(placeText(job('1'))).toBe('Muster GmbH, Berlin')
  expect(placeText(job('1', { city: null }))).toBe('Muster GmbH')
})

test('the switch names the language only if all jobs ask for the same one', () => {
  const [one, other] = [job('1', { languages: [english()] }), job('2', { languages: [german] })]
  expect(askText([one])).toBe('1 job that asks for better English')
  expect(askText([one, one])).toBe('2 jobs that ask for better English')
  expect(askText([one, other])).toBe('2 jobs that ask for a language you don\'t speak well enough')
})
