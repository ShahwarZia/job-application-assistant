import type { FoundJob } from '~/types'

/** The languages that a job asks for and that you don't speak well enough. */
export const languageGaps = (job: FoundJob) => job.languages.filter(language => language.verdict === 'gap' && !language.optional)

/**
 * The jobs that you see, in their order: those with a language gap come last. Home and the
 * page Jobs both show this list, or their numbers would not fit together.
 */
export function wantedJobs(jobs: FoundJob[]): FoundJob[] {
  const wanted = jobs.filter(job => !job.is_hidden)
  return [...wanted.filter(job => !languageGaps(job).length), ...wanted.filter(job => languageGaps(job).length)]
}

export const placeText = (job: FoundJob) => [job.employer, job.city].filter(Boolean).join(', ')
export const skillText = (job: FoundJob) => `${job.skill_hits.length || 'none'} of your skills`

/** For example "asks for English C2", or '' if you speak all languages well enough. */
export function gapText(job: FoundJob): string {
  const gaps = languageGaps(job).map(({ language, required_level }) => required_level ? `${language} ${required_level}` : `better ${language}`)
  return gaps.length ? `asks for ${gaps.join(' and ')}` : ''
}

/** One line for a narrow column: the company, and the most important thing about the job. */
export const jobNote = (job: FoundJob) => `${job.employer}, ${gapText(job) || skillText(job)}`
