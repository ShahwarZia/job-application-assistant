const PAUSE = 2000

/**
 * Keeps the letters up to date. Only the layout calls it, so the API is asked once.
 *
 * It asks every two seconds, but only while a letter is written, and only for that one. The
 * others can't change before it is done. Asking still works after the API has started again,
 * and a connection for news (server-sent events) would have to notice that by itself.
 */
export function useWatchedLetters() {
  const { setup } = useSetup()
  const { letters, loadLetters, loadLetter } = useLetters()
  const { columns } = useBoard()
  let timer: ReturnType<typeof setTimeout> | undefined
  let ended = false

  /** Also without a list: the first question can fail, and nothing else would ask again. */
  const hasToAsk = computed(() => Boolean(setup.value) && (!letters.value || columns.value.writing.length > 0))

  async function ask() {
    const now = columns.value.writing.find(letter => letter.state.kind === 'writing')
    const letter = now && (await loadLetter(now.run_id)).letter
    // It is done, so the next one has its turn. Or it is gone, or the API gives no answer.
    if (letter?.state.kind !== 'writing') await loadLetters()
    timer = undefined
    askSoon()
  }

  function askSoon() {
    if (!ended && !timer && hasToAsk.value) timer = setTimeout(ask, PAUSE)
  }

  watch(hasToAsk, askSoon)
  // Not when the page opens: it is ready before the API.
  watch(setup, (ready) => { if (ready) loadLetters() }, { immediate: true })

  // Another tab or the terminal can change a letter too.
  function lookAgain() {
    if (setup.value && document.visibilityState === 'visible') loadLetters()
  }
  onMounted(() => document.addEventListener('visibilitychange', lookAgain))
  onBeforeUnmount(() => {
    ended = true
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', lookAgain)
  })
}
