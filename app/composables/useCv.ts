import type { DraftProfile, CvPiece } from '~/types'

/**
 * A new CV on its way into your profile. The text lies only in the memory of this tab: never in
 * a cookie, in localStorage, in the URL or in a log. It is still there after a look at another
 * page, because the AI has only some requests a day.
 */
export function useCv() {
  const pieces = useState<CvPiece[] | null>('cv-text', () => null)
  const draft = useState<DraftProfile | null>('cv-draft', () => null) // the answer of the AI
  const waiting = useState<'' | 'file' | 'ai'>('cv-waiting', () => '')
  const problem = useState('cv-problem', () => '')

  /** One step at a time. `work` answers with the problem, or with '' if it works. */
  async function during(step: 'file' | 'ai', work: () => Promise<string>) {
    if (waiting.value) return
    waiting.value = step
    problem.value = ''
    problem.value = await work()
    waiting.value = ''
  }

  /** The API reads the file on this PC and asks no AI. */
  const read = (cv: File) => during('file', async () => {
    const body = new FormData()
    body.append('cv', cv)
    // openapi-typescript describes a file as a text.
    const { data, error } = await api.POST('/profile/cv', { body: body as never })
    if (data) pieces.value = data
    return data ? '' : problemOf(error)
  })

  const send = () => during('ai', async () => {
    const text = visibleText(pieces.value ?? [])
    if (!text.trim()) return 'Everything is black, so there is nothing to send.'
    const { data, error } = await api.POST('/profile/draft', { body: { text } })
    if (data) draft.value = data
    return data ? '' : problemOf(error)
  })

  function drop() {
    pieces.value = draft.value = null
    problem.value = ''
  }

  return { pieces, draft, waiting, problem, read, send, drop }
}
