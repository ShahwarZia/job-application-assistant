import type { JobAd, JobList } from '~/types'

const MAX_AGE = 12 * 60 * 60 * 1000 // after that, the app searches again by itself

/** The jobs of the last search. The API remembers them, so they are there at once. */
export function useFoundJobs() {
  const list = useState<JobList | null>('found-jobs', () => null)
  const searching = useState('jobs-searching', () => false)
  const problem = useState('jobs-problem', () => '') // why there are no jobs, or no new ones
  const ads = useState<Record<string, JobAd | 'loading' | 'gone' | 'failed'>>('job-ads', () => ({}))

  /** Loads the jobs of the last search, and searches again if they are old. */
  async function openJobs() {
    if (searching.value) return
    const { data, error } = await api.GET('/jobs')
    problem.value = data ? '' : problemOf(error)
    if (!data) return
    list.value = data
    const isOld = !data.searched_at || Date.now() - Date.parse(data.searched_at) > MAX_AGE
    if (isOld) await search()
  }

  async function search() {
    if (searching.value) return
    searching.value = true
    problem.value = ''
    const { data, error } = await api.POST('/jobs/search', { body: {} })
    searching.value = false
    if (data) list.value = data // otherwise the jobs of the last search stay
    else problem.value = problemOf(error)
  }

  /**
   * Takes a job off the board or brings it back. The API remembers it, so no later search
   * brings the job back. Answers with the problem, or with '' if it works.
   */
  async function hideJob(ref: string, hidden: boolean) {
    const { data, error } = await api.POST('/jobs/hidden', { body: { ref, hidden } })
    if (data) list.value = data
    return data ? '' : problemOf(error)
  }

  /** The text of an ad. Call it only for an ad on the screen, because each one asks the job board. */
  async function loadAd(ref: string) {
    const known = ads.value[ref]
    if (known && known !== 'failed') return
    ads.value[ref] = 'loading'
    const { data, response } = await api.GET('/jobs/{ref}', { params: { path: { ref } } })
    ads.value[ref] = data ?? (response.status === 404 ? 'gone' : 'failed')
  }

  return { list, searching, problem, ads, openJobs, hideJob, loadAd }
}
