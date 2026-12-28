/** One letter while you review it, and its parts as they stand on the paper. */
export function useReview(runId: string) {
  const { setup } = useSetup()
  const { letters, texts, loadLetter } = useLetters()
  const letter = computed(() => texts.value[runId])
  const summary = computed(() => letters.value?.find(one => one.run_id === runId))
  /** From the list, because a letter in the queue is only asked for when it has its turn. */
  const state = computed(() => summary.value?.state ?? letter.value?.state)
  const fields = computed(() => letter.value ? toFields(letter.value) : [])

  const isGone = ref(false)
  const failed = ref(false) // no answer, which says nothing about the letter

  async function load() {
    const answer = await loadLetter(runId)
    isGone.value = answer.isGone
    failed.value = !answer.letter
  }
  // The page is ready before the API.
  watch(setup, (ready) => { if (ready) load() }, { immediate: true })
  // Another window or the terminal has changed the letter, or it is ready now.
  watch(() => [summary.value?.changed_at, summary.value?.state.kind], () => {
    if (!letters.value || !letter.value) return
    if (summary.value?.changed_at !== letter.value.changed_at || summary.value.state.kind !== letter.value.state.kind) load()
  })

  return { letter, state, fields, isGone, failed, load }
}
