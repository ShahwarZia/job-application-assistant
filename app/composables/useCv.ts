import type { Career, CvPiece, DraftProfile } from '~/types'

/**
 * A new CV on its way into your profile. The text lies only in the memory of this tab: never in
 * a cookie, in localStorage, in the URL or in a log. It is still there after a look at another
 * page, because the AI has only some requests a day.
 */
export function useCv() {
  const pieces = useState<CvPiece[] | null>('cv-text', () => null)
  const draft = useState<DraftProfile | null>('cv-draft', () => null) // the answer of the AI
  const choices = useState<Choice[]>('cv-choices', () => [])
  const savedCareer = useState<Career | null>('saved-career', () => null)
  const typedCity = useState('cv-city', () => '') // only if the app knows none
  const waiting = useState<'' | 'file' | 'ai' | 'save'>('cv-waiting', () => '')
  const problem = useState('cv-problem', () => '')
  const { askAgain } = useSetup()
  const { saved: savedProfile, setSaved, loadProfile } = useMyData()
  const saved = computed<SavedData>(() => ({ profile: savedProfile.value, career: savedCareer.value }))

  /** Your data as it is after "Save". */
  const lists = computed(() => afterChoices(saved.value, choices.value))
  const knownCity = computed(() => (saved.value.profile ?? draft.value?.profile)?.city ?? '')
  const city = computed(() => knownCity.value || typedCity.value.trim())
  /** Without an answer for the career, the page says so, and nothing has been compared. */
  const unchanged = computed(() => draft.value?.career ? unchangedStations(savedCareer.value, choices.value) : [])
  const whyNot = computed(() => draft.value ? whyNotSaved(lists.value, city.value) : '')

  /** One step at a time. `work` answers with the problem, or with '' if it works. */
  async function during(step: 'file' | 'ai' | 'save', work: () => Promise<string>) {
    if (waiting.value) return
    waiting.value = step
    problem.value = ''
    problem.value = await work()
    waiting.value = ''
  }

  /** Your files as they are now. My data or another window can change them while you choose. */
  async function loadSaved(): Promise<string> {
    await askAgain()
    const [unknown, career] = await Promise.all([loadProfile(), api.GET('/career')])
    if (unknown) return unknown
    // 409: there is none yet. Any other error must not look like that, or a save would replace your career.
    if (career.error && career.response.status !== 409) return problemOf(career.error)
    savedCareer.value = career.data ?? null
    return ''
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
    const unknown = await loadSaved() // before the AI, so that a problem costs no request
    if (unknown) return unknown
    const { data, error } = await api.POST('/profile/draft', { body: { text } })
    if (!data) return problemOf(error)
    choices.value = choicesOf(data, { profile: Boolean(saved.value.profile), career: Boolean(saved.value.career) })
    draft.value = data
    return ''
  })

  /**
   * Puts your choices into both files. If the second one fails, you can save again: the same
   * choices twice change nothing. Answers with true if all is saved.
   */
  async function save() {
    await during('save', async () => {
      const unknown = await loadSaved()
      if (unknown || !draft.value || whyNot.value) return unknown // the page shows `whyNot` itself
      const { stations, ...entries } = lists.value
      const { data, error } = await api.PUT('/profile', { body: { ...(saved.value.profile ?? draft.value.profile), ...entries, city: city.value } })
      if (!data) return problemOf(error)
      setSaved(data, { keeps: false }) // the page has said that your changes on My data go
      // Without a good answer for the career, or without anything in it, your file stays as it is.
      if (draft.value.career && (saved.value.career || stations.length)) {
        const { error } = await api.PUT('/career', { body: { stations } })
        if (error) return problemOf(error)
      }
      await askAgain()
      drop()
      return ''
    })
    return !draft.value
  }

  function drop() {
    pieces.value = draft.value = null
    choices.value = []
    typedCity.value = problem.value = ''
  }

  return { pieces, draft, choices, unchanged, lists, knownCity, typedCity, whyNot, waiting, problem, loadSaved, read, send, save, drop }
}
