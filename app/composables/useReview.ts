import { useEventListener } from '@vueuse/core'
import type { Decision, Letter } from '~/types'

const PAUSE = 1500 // after so long without a key, a change is saved and checked
const NOT_SAVED = 'not-saved' // one message, and not a new one for each try

/**
 * One letter while you review it: the fields that you type into, and the check after each
 * change. The fields keep your text until it is saved, whatever the API answers.
 */
export function useReview(runId: string) {
  const { setup } = useSetup()
  const { letters, texts, loadLetter, decideLetter } = useLetters()
  const toast = useToast()

  /**
   * The letter behind the fields. Not simply the newest one: each change names the letter that
   * you have seen, so the API refuses it if another window was faster.
   */
  const letter = shallowRef<Letter>()
  const fields = ref<Field[]>([])
  const typing = ref<number>() // the field with the cursor
  const summary = computed(() => letters.value?.find(one => one.run_id === runId))
  /** From the list, because a letter in the queue is only asked for when it has its turn. */
  const state = computed(() => summary.value?.state ?? letter.value?.state)

  const isGone = ref(false)
  const failed = ref(false) // no answer, which says nothing about the letter
  const saving = ref(false)
  const undoing = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let hasLeft = false // you are on another page already

  async function load() {
    const answer = await loadLetter(runId)
    isGone.value = answer.isGone
    failed.value = !answer.letter
  }
  // The page is ready before the API.
  watch(setup, (ready) => { if (ready) load() }, { immediate: true })
  // Another window or the terminal has changed the letter, or it is ready now.
  watch(() => [summary.value?.changed_at, summary.value?.state.kind], () => {
    const newest = texts.value[runId]
    if (!letters.value || !newest) return
    if (summary.value?.changed_at !== newest.changed_at || summary.value.state.kind !== newest.state.kind) load()
  })
  // During a change, its own answer comes here too. inTurn() looks again at its end.
  watch(() => texts.value[runId], () => { if (!saving.value) showNewest() }, { immediate: true })

  /** What the API doesn't have yet. */
  function changes() {
    return letter.value ? difference(toParts(fields.value), toParts(toFields(letter.value))) : null
  }

  function show(now: Letter) {
    letter.value = now
    fields.value = toFields(now)
  }

  /** Only if nothing of yours gets lost, and never under your cursor, unless it is another letter. */
  function showNewest() {
    const now = texts.value[runId]
    if (!now || changes()) return
    if (typing.value === undefined || now.etag !== letter.value?.etag) show(now)
    else letter.value = now
  }

  // One change after the other. Two at the same time would name the same letter, and the API
  // would refuse the second one.
  let last: Promise<unknown> = Promise.resolve()
  function inTurn<T>(change: () => Promise<T>): Promise<T> {
    const mine = last.then(change).finally(showNewest)
    last = mine.catch(() => {})
    return mine
  }

  /** Sends a decision about the letter in the fields. Without an answer, a message says why. */
  async function send(decision: Decision): Promise<Letter | undefined> {
    const seen = letter.value!
    saving.value = true
    const answer = await decideLetter(runId, seen.etag, decision)
    const other = answer.isRefused ? await loadLetter(runId) : undefined
    saving.value = false
    if (answer.letter) {
      toast.remove(NOT_SAVED)
      return answer.letter
    }
    const now = other?.letter
    isGone.value = other?.isGone ?? false
    if (isGone.value || hasLeft || (now && (now.etag !== seen.etag || isLocked(now.state)))) {
      tellWhatIsLost(seen, answer.problem)
      if (now) show(now)
    }
    // Your text stays in its field, so you can go on and try again.
    else toast.add({
      id: NOT_SAVED, title: 'Your change is not saved', description: answer.problem, duration: 0,
      actions: [{ label: 'Try again', size: 'lg', variant: 'link', class: 'px-0 text-pencil-200 hover:text-paper active:text-paper', closeOnClick: false, onClick: () => { save() } }],
    })
  }

  /** Your text can't stay in its field, so it comes into a message that waits until you close it. */
  function tellWhatIsLost(seen: Letter, problem: string) {
    toast.remove(NOT_SAVED)
    const mine = unsavedText(fields.value, seen)
    if (!mine) return toast.add({ title: 'Your change is not saved', description: problem, duration: 0 })
    toast.add({
      title: 'This is not saved', description: mine, duration: 0,
      ui: { description: 'max-h-60 overflow-y-auto whitespace-pre-line select-text' },
      actions: [{ label: 'Copy it', size: 'lg', variant: 'link', class: 'px-0 text-pencil-200 hover:text-paper active:text-paper', closeOnClick: false, onClick: () => { navigator.clipboard.writeText(mine) } }],
    })
  }

  /** Saves what is in the fields, and gives them the marks of the check. False if it didn't work. */
  async function saveNow(): Promise<boolean> {
    clearTimeout(timer)
    const before = letter.value
    const changed = changes()
    if (!before || !changed) return true
    const counts = countPieces(fields.value) // you can type on while the API checks
    const now = await send({ action: 'edit', ...changed })
    if (!now) return false
    keepSteps(now, [...past.value, toParts(toFields(before))])
    letter.value = now
    let at = 0
    fields.value.forEach((field, index) => {
      if (field.kind !== 'text') return
      const own = now.paragraphs.slice(at, at += counts[index]!)
      field.facts = own.flatMap(paragraph => paragraph.facts)
      field.problems = own.flatMap(paragraph => paragraph.problems)
    })
    return true
  }
  const save = () => inTurn(saveNow)

  // The steps for "Undo", for the whole app, so they are still there after a look at Home. They
  // count only for the letter after your last change: if another window changes it, going back
  // would delete what was done there.
  const steps = useState<Record<string, { etag: string, past: Parts[] }>>('review-steps', () => ({}))
  const past = computed(() => {
    const mine = steps.value[runId]
    return mine && mine.etag === letter.value?.etag ? mine.past : []
  })
  const keepSteps = (now: Letter, past: Parts[]) => { steps.value[runId] = { etag: now.etag, past } }

  function undo() {
    return inTurn(async () => {
      if (!await saveNow()) return
      const before = past.value.at(-1)
      if (!before) return
      undoing.value = true // so nobody types into a text that is about to change
      const now = await send({ action: 'edit', ...before })
      undoing.value = false
      if (!now) return
      keepSteps(now, past.value.slice(0, -1))
      show(now)
    })
  }

  function type(index: number, text: string) {
    fields.value[index]!.text = text
    clearTimeout(timer)
    timer = setTimeout(save, PAUSE)
  }
  function enter(index: number) { typing.value = index }
  function leave() {
    typing.value = undefined
    save()
  }

  useEventListener(window, 'beforeunload', (event) => { if (saving.value || changes()) event.preventDefault() })
  onBeforeUnmount(() => {
    hasLeft = true
    typing.value = undefined
    save()
  })

  return { letter, state, fields, isGone, failed, load, saving, undoing, canUndo: computed(() => past.value.length > 0), type, enter, leave, undo }
}
