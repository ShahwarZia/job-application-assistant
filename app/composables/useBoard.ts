/** What lies in the four columns, and where it is your turn. It asks the API nothing. */
export function useBoard() {
  const { list } = useFoundJobs()
  const { all } = useJobList()
  const { letters } = useLetters()

  /** Without the letters, a job that has one already would look like a new job. */
  const loaded = computed(() => Boolean(list.value && letters.value))
  const columns = computed(() => toColumns(loaded.value ? all.value : [], letters.value ?? []))
  const turn = computed(() => whoseTurn(columns.value))

  return { loaded, columns, turn }
}
