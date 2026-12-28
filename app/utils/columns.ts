import type { FoundJob, LetterSummary } from '~/types'

/** The four steps from a job to a finished letter. Each one is a column on Home. `short` is for a phone. */
export const STEPS = [
  { key: 'found', label: 'Found', short: 'Found', hint: '' },
  { key: 'writing', label: 'Being written', short: 'Writing', hint: 'The app writes your letters here. You don\'t have to wait, so pick the next job.' },
  { key: 'you', label: 'Needs you', short: 'Needs you', hint: 'You read each letter here. Change it, send it back or approve it.' },
  { key: 'approved', label: 'Approved', short: 'Approved', hint: 'Your letters as PDF, ready to send.' },
] as const
export type StepKey = typeof STEPS[number]['key']

export const hintOf = (key: StepKey) => STEPS.find(step => step.key === key)!.hint

/** The language that a job asks for and that you don't speak well enough. */
export const languageGap = (job: FoundJob) =>
  job.languages.find(language => language.verdict === 'gap' && !language.optional)?.language

/** What lies in which column, in its order. */
export function toColumns(jobs: FoundJob[], letters: LetterSummary[]) {
  const inState = (...kinds: LetterSummary['state']['kind'][]) => letters.filter(letter => kinds.includes(letter.state.kind))
  const before = ({ state }: LetterSummary) => state.kind === 'queued' ? state.before : 0

  const taken = new Set(letters.map(letter => letter.job?.ref))
  const open = jobs.filter(job => !job.is_hidden && !taken.has(job.ref))
  return {
    found: [...open.filter(job => !languageGap(job)), ...open.filter(languageGap)],
    writing: inState('writing', 'queued').sort((a, b) => before(a) - before(b)),
    you: [...inState('review'), ...inState('failed', 'stopped')],
    approved: inState('exported'),
  }
}
export type Columns = ReturnType<typeof toColumns>

/** Where the green circle is: a letter that waits for you comes before a new job. */
export function whoseTurn(columns: Columns): StepKey | null {
  if (columns.you.length) return 'you'
  return columns.found.length ? 'found' : null
}
