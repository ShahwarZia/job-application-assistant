import type { JobAd, JobList, NewSearch } from '~/types'

const MAX_AGE = 12 * 60 * 60 * 1000 // after that, the app searches again by itself

/** The jobs of the last search. The API remembers them, so they are there at once. */
export function useFoundJobs() {
  const list = useState<JobList | null>('found-jobs', () => null)
  const running = useState<NewSearch | null>('running-search', () => null) // what is searched now
  const searching = computed(() => Boolean(running.value))
  const problem = useState('jobs-problem', () => '') // why there are no jobs, or no new ones
  const { loadProfile } = useMyData()
  const ads = useState<Record<string, JobAd | 'loading' | 'gone' | 'failed'>>('job-ads', () => ({}))

  /**
   * The jobs of the last search. Your profile comes with them, because it has the order of your
   * skills. Without one, they stay in the order of the API.
   */
  async function loadJobs() {
    const [{ data, error }] = await Promise.all([api.GET('/jobs'), loadProfile()])
    problem.value = data ? '' : problemOf(error)
    if (data) list.value = data
    return data
  }

  /** Loads the jobs, and searches again if they are old. */
  async function openJobs() {
    if (searching.value) return
    const data = await loadJobs()
    if (!data) return
    const isOld = !data.searched_at || Date.now() - Date.parse(data.searched_at) > MAX_AGE
    if (isOld) await searchAgain()
  }

  /** What you leave out, the API takes from your profile. */
  async function search(values: NewSearch = {}) {
    if (searching.value) return
    running.value = values
    problem.value = ''
    const { data, error } = await api.POST('/jobs/search', { body: values })
    await loadProfile() // the terminal can have changed it, and the new jobs would miss a new skill
    running.value = null
    if (data) list.value = data // otherwise the jobs of the last search stay
    else problem.value = problemOf(error)
  }

  /**
   * The last search once more. If it came from your profile, nothing is sent, so the API takes
   * what your profile says today.
   */
  async function searchAgain() {
    if (!list.value) return openJobs() // we don't know the last search yet
    const last = list.value.search
    await search(last?.is_own ? { search_terms: last.search_terms, where: last.where, radius_km: last.radius_km } : {})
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

  return { list, running, searching, problem, ads, loadJobs, openJobs, search, searchAgain, hideJob, loadAd }
}
