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
export const labelOf = (key: StepKey) => STEPS.find(step => step.key === key)!.label

/** The step where a letter is. */
export function stepOf({ state }: LetterSummary): Exclude<StepKey, 'found'> {
  if (state.kind === 'writing' || state.kind === 'queued') return 'writing'
  return state.kind === 'exported' ? 'approved' : 'you'
}

/** What lies in which column, in its order. `jobs` are those of `wantedJobs()`. */
export function toColumns(jobs: FoundJob[], letters: LetterSummary[]) {
  const inStep = (step: StepKey) => letters.filter(letter => stepOf(letter) === step)
  const isReview = ({ state }: LetterSummary) => state.kind === 'review'
  const before = ({ state }: LetterSummary) => state.kind === 'queued' ? state.before : 0

  const taken = new Set(letters.map(letter => letter.job?.ref))
  return {
    found: jobs.filter(job => !taken.has(job.ref)),
    writing: inStep('writing').sort((a, b) => before(a) - before(b)),
    you: [...inStep('you').filter(isReview), ...inStep('you').filter(letter => !isReview(letter))],
    approved: inStep('approved'),
  }
}
export type Columns = ReturnType<typeof toColumns>

/** Where the green circle is: a letter that waits for you comes before a new job. */
export function whoseTurn(columns: Columns): StepKey | null {
  if (columns.you.length) return 'you'
  return columns.found.length ? 'found' : null
}
