import type { FoundJob } from '~/types'

/** The languages that a job asks for and that you don't speak well enough. */
export const languageGaps = <Language extends FoundJob['languages'][number]>(job: { languages: Language[] }) =>
  job.languages.filter(language => language.verdict === 'gap' && !language.optional)

/**
 * The jobs that you see, in their order: those with a language gap come last. Home and the
 * page Jobs both show this list, or their numbers would not fit together.
 */
export function wantedJobs(jobs: FoundJob[], hidesGaps = false): FoundJob[] {
  const wanted = jobs.filter(job => !job.is_hidden)
  const fitting = wanted.filter(job => !languageGaps(job).length)
  return hidesGaps ? fitting : [...fitting, ...wanted.filter(job => languageGaps(job).length)]
}

export const placeText = (job: FoundJob) => [job.employer, job.city].filter(Boolean).join(', ')
export const skillText = (job: FoundJob) => `${job.skill_hits.length || 'none'} of your skills`

/** For example "asks for English C2", or '' if you speak all languages well enough. */
export function gapText(job: FoundJob): string {
  const gaps = languageGaps(job).map(({ language, required_level }) => required_level ? `${language} ${required_level}` : `better ${language}`)
  return gaps.length ? `asks for ${gaps.join(' and ')}` : ''
}

/** For the switch that hides them, for example "15 jobs that ask for better German". */
export function askText(jobs: FoundJob[]): string {
  const languages = new Set(jobs.flatMap(job => languageGaps(job).map(({ language }) => language)))
  const what = languages.size === 1 ? `better ${[...languages][0]}` : 'a language you don\'t speak well enough'
  return `${jobs.length === 1 ? '1 job that asks' : `${jobs.length} jobs that ask`} for ${what}`
}

/** One line for a narrow column: the company, and the most important thing about the job. */
export const jobNote = (job: FoundJob) => `${job.employer}, ${gapText(job) || skillText(job)}`
