import type { Interview, Topic } from '~/types'

const PAUSE = 1500 // after so long without a key, your answers are saved

// Once for the whole app, not for each component: you can leave the page and come back during a save.
let last: Promise<unknown> = Promise.resolve()
let timer: ReturnType<typeof setTimeout> | undefined
let isGuarded = false

/**
 * One after the other. Two saves at the same time could save the older text last, and a list that
 * was asked for before a save could bring the text from before it.
 */
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const mine = last.then(work)
  last = mine.catch(() => {})
  return mine
}

/** The interview, one topic after the other. Your answers save themselves while you type. */
export function useInterview() {
  const interview = useState<Interview | null>('interview', () => null) // as it is saved
  const answers = useState<Record<string, string[]>>('interview-answers', () => ({})) // by topic, as they stand in the fields
  const working = useState<string[]>('interview-working', () => []) // topics that wait for the API, or 'questions'
  const problems = useState<Record<string, string>>('interview-problems', () => ({})) // like `working`
  const tellLost = useLostText()

  const all = computed(() => interview.value?.topics ?? [])
  const topics = computed(() => shownTopics(all.value))
  const find = (id: string) => all.value.find(topic => topic.id === id)
  const unsaved = computed(() => all.value.filter(topic => topic.state !== 'done' && !isSaved(topic, answers.value[topic.id!])))

  /** What is saved now. `seen` is what your fields began with. */
  function keepFields(id: string, seen: Topic | undefined, now: Topic | undefined) {
    const { answers: mine, lost } = mergeAnswers(seen, answers.value[id], now)
    answers.value[id] = mine
    for (const { question, text } of lost) tellLost(text, { title: 'Your answer is not saved, because another window has changed this topic', about: question })
  }
  function take(topic: Topic, seen = find(topic.id!)) {
    keepFields(topic.id!, seen, topic)
    interview.value = { topics: all.value.map(old => old.id === topic.id ? topic : old) }
  }

  async function loadNow(): Promise<string> {
    const { data, error } = await api.GET('/interview')
    if (!data) return problemOf(error)
    const before = all.value
    interview.value = data
    for (const id of new Set([...before, ...data.topics].map(topic => topic.id!))) keepFields(id, before.find(topic => topic.id === id), find(id))
    return ''
  }
  /** Answers with the problem, or with '' if it works. What you have typed stays. */
  const load = () => inTurn(loadNow)

  /**
   * Loads first, like "Save" on My data. The API takes any text for any question, so without this an
   * old window would delete the answers of another one.
   */
  async function saveNow() {
    clearTimeout(timer)
    for (const topic of all.value) if (!unsaved.value.includes(topic)) problems.value[topic.id!] = ''
    if (!unsaved.value.length) return
    const unknown = await loadNow()
    for (const topic of unsaved.value) {
      const id = topic.id!
      problems.value[id] = unknown
      if (unknown) continue
      const sent = answers.value[id]!.map(answer => answer.trim())
      const { data, error } = await api.PUT('/interview/topics/{topic_id}/answers', { params: { path: { topic_id: id } }, body: { answers: sent } })
      if (data) take(data, { ...topic, questions: topic.questions.map((question, i) => ({ ...question, answer: sent[i]! })) }) // you can type on meanwhile
      else problems.value[id] = problemOf(error)
    }
  }
  const save = () => inTurn(saveNow)

  function type() {
    clearTimeout(timer)
    timer = setTimeout(save, PAUSE)
  }

  /** One work for each topic. `ask` answers with the problem. True if it works. */
  async function during(work: string, ask: () => Promise<string>): Promise<boolean> {
    if (working.value.includes(work)) return false
    working.value = [...working.value, work]
    const problem = await ask()
    problems.value[work] = problem
    working.value = working.value.filter(one => one !== work)
    return !problem
  }

  /**
   * The first time all topics, and after a new CV only what is new. At most one request to the AI. That
   * takes a while and you can type meanwhile, so it isn't in turn, and its answer is only loaded after it.
   */
  const prepare = () => during('questions', async () => {
    await save()
    const { error } = await api.POST('/interview', { body: {} })
    return error ? problemOf(error) : load()
  })

  /** Skips a topic, or brings it back, also one that is done. Your answers stay. */
  const skip = (id: string, skipped: boolean) => during(id, async () => {
    await save()
    if (problems.value[id]) return problems.value[id]
    return inTurn(async () => {
      const { data, error } = await api.POST('/interview/topics/{topic_id}/skip', { params: { path: { topic_id: id } }, body: { skipped } })
      if (data) take(data)
      else await loadNow() // another window was faster, so show what it has done
      return data ? '' : problemOf(error)
    })
  })

  /**
   * For the page. It also saves when you look at another tab, because an iPad closes a tab without
   * asking. And when you come back, another window can have changed something.
   */
  function keepSaved() {
    onBeforeUnmount(save)
    if (isGuarded) return
    isGuarded = true // for good: if a save has failed, your text waits here, also while you are on another page
    window.addEventListener('beforeunload', (event) => {
      if (!unsaved.value.length) return
      event.preventDefault()
      save() // it goes on behind the question of the browser
    })
    document.addEventListener('visibilitychange', () => {
      if (interview.value) (document.hidden ? save : load)()
    })
  }

  return { interview, topics, answers, working, problems, load, save, type, prepare, skip, keepSaved }
}
