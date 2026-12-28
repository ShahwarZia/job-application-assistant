import type { Decision, Letter, LetterSummary } from '~/types'

let newest = 0 // counts what we know about the letters, so that no old answer replaces it

/** All letters, and the whole text of those that are on the screen. */
export function useLetters() {
  const letters = useState<LetterSummary[] | null>('letters', () => null) // null: not loaded yet
  const texts = useState<Record<string, Letter>>('letter-texts', () => ({}))

  async function loadLetters() {
    const mine = ++newest
    const { data } = await api.GET('/letters')
    if (data && mine === newest) letters.value = data
  }

  /** Without a letter, `isGone` says whether it was deleted or the API only gave no answer. */
  async function loadLetter(runId: string) {
    const { data, response } = await api.GET('/letters/{run_id}', { params: { path: { run_id: runId } } })
    if (data) keep(data)
    return { letter: data, isGone: response.status === 404 }
  }

  /**
   * A page of the finished letter. As a file and not as an address, so that the page can show
   * the old picture until the new one is there. Whoever asks frees it with `revokeObjectURL()`.
   */
  async function loadPage(runId: string, number: number) {
    const { data, error } = await api.GET('/letters/{run_id}/pages/{number}', { params: { path: { run_id: runId, number } }, parseAs: 'blob' })
    return data ? { url: URL.createObjectURL(data), problem: '' } : { url: '', problem: problemOf(error) }
  }

  /** In the list too, or the card would still show the step from before. */
  function keep(letter: Letter) {
    newest++
    texts.value[letter.run_id] = letter
    const all = letters.value
    if (!all) return // one letter alone would look like the whole list
    const isKnown = all.some(other => other.run_id === letter.run_id)
    letters.value = isKnown ? all.map(other => other.run_id === letter.run_id ? letter : other) : [letter, ...all]
  }

  /**
   * Changes a letter. `seen` is the etag of the letter that you have on the screen. If it is
   * another one by now, or takes no decision, `isRefused` is true and nothing has changed.
   */
  async function decideLetter(runId: string, seen: string, decision: Decision) {
    const { data, error, response } = await api.POST('/letters/{run_id}/decision', {
      params: { path: { run_id: runId } }, body: { text: '', ...decision, etag: seen },
    })
    if (data) keep(data)
    return { letter: data, problem: data ? '' : problemOf(error), isRefused: response.status === 409 || response.status === 404 }
  }

  /** Deletes a letter for good. Answers with the problem, or with '' if it is gone. */
  async function deleteLetter(runId: string) {
    const { error, response } = await api.DELETE('/letters/{run_id}', { params: { path: { run_id: runId } } })
    if (error && response.status !== 404) return problemOf(error) // 404: another window was faster
    newest++
    letters.value = letters.value?.filter(one => one.run_id !== runId) ?? null
    texts.value = Object.fromEntries(Object.entries(texts.value).filter(([id]) => id !== runId))
    return ''
  }

  /** Starts a letter for a job. Answers with the problem, or with '' if it works. */
  async function writeLetter(ref: string) {
    const { data, error } = await api.POST('/letters', { body: { ref } })
    if (data) keep(data)
    return data ? '' : problemOf(error)
  }

  /** Goes on with a failed or stopped letter. Answers like `writeLetter`. */
  async function retryLetter(runId: string) {
    const { data, error } = await api.POST('/letters/{run_id}/retry', { params: { path: { run_id: runId } } })
    if (data) keep(data)
    return data ? '' : problemOf(error)
  }

  return { letters, texts, loadLetters, loadLetter, loadPage, decideLetter, deleteLetter, writeLetter, retryLetter }
}
