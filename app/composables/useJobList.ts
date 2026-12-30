/**
 * The jobs of the last search that you see, for Home and for the page Jobs. It asks the API
 * nothing. The switch counts for both pages too, and the browser remembers it.
 */
export function useJobList() {
  const { list } = useFoundJobs()
  const { saved: profile } = useMyData()

  const saved = useCookie<boolean>('hide-gaps', { default: () => false, maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  // Each call of useCookie() has its own value, so the state is what all components share.
  const state = useState('hides-gaps', () => saved.value)
  /** No jobs that ask for a language you don't speak well enough. */
  const hidesGaps = computed({
    get: () => state.value,
    set: (hides) => { state.value = saved.value = hides },
  })

  const found = computed(() => (list.value?.jobs ?? []).map(job => withMySkills(job, profile.value?.skills)))
  const all = computed(() => wantedJobs(found.value, hidesGaps.value))
  const fresh = computed(() => all.value.filter(job => job.is_new))
  const dropped = computed(() => found.value.filter(job => job.is_hidden))
  const withGap = computed(() => wantedJobs(found.value).filter(job => languageGaps(job).length))
  return { all, fresh, dropped, withGap, hidesGaps }
}
