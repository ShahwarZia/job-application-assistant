import type { Letter, LetterSummary } from '~/types'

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

  async function loadLetter(runId: string) {
    const { data } = await api.GET('/letters/{run_id}', { params: { path: { run_id: runId } } })
    if (data) keep(data)
    return data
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

  return { letters, texts, loadLetters, loadLetter, writeLetter, retryLetter }
}
