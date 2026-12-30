import type { Career, NewFact, SavedFact } from '~/types'

/** `problem` is '' if it works. With `isGone`, another window has deleted this fact. */
export interface FactAnswer { problem: string, id?: string, isGone?: boolean }

/**
 * What a letter may say about you. A change goes into the list from its own answer, and the list
 * isn't loaded again: a fact that another window has deleted would take your text with it.
 */
export function useFacts() {
  const facts = useState<SavedFact[] | null>('facts', () => null)
  const career = useState<Career | null>('saved-career', () => null) // for your employers, the same as in useCv()
  const { askAgain } = useSetup()
  const places = computed(() => placesOf(facts.value ?? [], career.value))

  /** Answers with the problem, or with '' if it works. Without a career, there are only fewer places. */
  async function load(): Promise<string> {
    const [mine, stations] = await Promise.all([api.GET('/facts'), api.GET('/career')])
    if (mine.data) facts.value = mine.data
    else if (mine.response.status === 409) facts.value = null // damaged. Without any answer, the old ones stay.
    if (stations.data || stations.response.status === 409) career.value = stations.data ?? null
    return mine.data ? '' : problemOf(mine.error)
  }

  async function add(fact: NewFact): Promise<FactAnswer> {
    const { data, error } = await api.POST('/facts', { body: fact })
    if (!data) return { problem: problemOf(error) }
    facts.value = withFact(facts.value ?? [], data)
    await askAgain() // with the first fact, step 3 of the first start is done
    return { problem: '', id: data.id }
  }

  async function change(id: string, fact: NewFact): Promise<FactAnswer> {
    const { data, error, response } = await api.PUT('/facts/{fact_id}', { params: { path: { fact_id: id } }, body: fact })
    if (response.status === 404) return { problem: 'Another window has deleted this fact. Copy your text if you still need it.', isGone: true }
    if (!data) return { problem: problemOf(error) }
    facts.value = withFact(facts.value ?? [], data)
    return { problem: '', id }
  }

  async function remove(id: string): Promise<FactAnswer> {
    const { error, response } = await api.DELETE('/facts/{fact_id}', { params: { path: { fact_id: id } } })
    if (error && response.status !== 404) return { problem: problemOf(error) } // 404: another window was faster
    forget(id)
    await askAgain() // without any fact, step 3 of the first start is open again
    return { problem: '' }
  }

  /** Only here, because the API doesn't have it any more. */
  function forget(id: string) { facts.value = facts.value?.filter(fact => fact.id !== id) ?? null }

  return { facts, career, places, load, add, change, remove, forget }
}
