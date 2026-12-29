/** The jobs of the last search that you see, for Home and for the page Jobs. It asks the API nothing. */
export function useJobList() {
  const { list } = useFoundJobs()
  const all = computed(() => wantedJobs(list.value?.jobs ?? []))
  const fresh = computed(() => all.value.filter(job => job.is_new))
  return { all, fresh }
}
