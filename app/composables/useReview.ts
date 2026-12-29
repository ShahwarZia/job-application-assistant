import { useEventListener } from '@vueuse/core'
import type { Decision, Letter } from '~/types'

/** What the letter was before a change of yours, or before you have sent it back. */
interface Step { parts: Parts, isSentBack: boolean }

const PAUSE = 1500 // after so long without a key, a change is saved and checked
const LOOK = 500 // nobody reads a problem in a shorter time, so it counts as not seen
const FAILED = 'review-failed' // one message, and not a new one for each try
const TITLES = { edit: 'Your change is not saved', send_back: 'The letter is not sent back', approve: 'The letter is not approved' }

/**
 * One letter while you review it: the fields that you type into, and the check after each
 * change. The fields keep your text until it is saved, whatever the API answers.
 */
export function useReview(runId: string) {
  const { setup } = useSetup()
  const { letters, texts, loadLetter, decideLetter, deleteLetter } = useLetters()
  const toast = useToast()
  const afterPress = useAfterPress()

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

  // The steps for "Undo", for the whole app, so they are still there after a look at Home. They
  // count only for the letter with this etag: if another window changes it, going back would
  // delete what was done there. '' stands for the letter that the model is still writing.
  const steps = useState<Record<string, { etag: string, past: Step[] }>>('review-steps', () => ({}))
  const past = computed(() => {
    const mine = steps.value[runId]
    return mine && (!mine.etag || mine.etag === letter.value?.etag) ? mine.past : []
  })
  const keepSteps = (etag: string, past: Step[]) => { steps.value[runId] = { etag, past } }

  // Since when each problem has been on the page. The second time is for a second paragraph with
  // the same problem.
  const shownSince: Record<string, number[]> = {}

  const isGone = ref(false)
  const failed = ref(false) // no answer, which says nothing about the letter
  const saving = ref(false)
  const deciding = ref(false) // nobody types into a text that is about to change or to be approved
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

  /** Each letter that you see comes through here. */
  function take(now: Letter) {
    letter.value = now
    for (const { key } of problemsOf(now)) shownSince[key] ??= []
    for (const [key, times] of Object.entries(shownSince)) {
      const count = problemsOf(now).filter(problem => problem.key === key).length
      while (times.length < count) times.push(Date.now())
    }
    // The new letter after a send back. From now on, the steps count for this one.
    const mine = steps.value[runId]
    if (mine && !mine.etag && now.state.kind === 'review') mine.etag = now.etag
  }
  function show(now: Letter) {
    take(now)
    fields.value = toFields(now)
  }

  /** Only if nothing of yours gets lost, and never under your cursor, unless it is another letter. */
  function showNewest() {
    const now = texts.value[runId]
    if (!now || changes()) return
    if (typing.value === undefined || now.etag !== letter.value?.etag) show(now)
    else take(now)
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
      toast.remove(FAILED)
      return answer.letter
    }
    const now = other?.letter
    isGone.value = other?.isGone ?? false
    if (isGone.value || hasLeft || (now && (now.etag !== seen.etag || isLocked(now.state)))) {
      tellWhatIsLost(seen, TITLES[decision.action], answer.problem)
      if (now) show(now)
      else letter.value = undefined // or the next save would tell you the same again
    }
    // Your text stays in its field, so you can go on and try again.
    else toast.add({
      id: FAILED, title: TITLES[decision.action], description: answer.problem, duration: 0,
      actions: decision.action !== 'edit' ? [] : [{ label: 'Try again', size: 'lg', variant: 'link', class: 'px-0 text-pencil-200 hover:text-paper active:text-paper', closeOnClick: false, onClick: () => { save() } }],
    })
  }

  /** Your text can't stay in its field, so it comes into a message that waits until you close it. */
  function tellWhatIsLost(seen: Letter, title: string, problem: string) {
    toast.remove(FAILED)
    const mine = unsavedText(fields.value, seen)
    if (!mine) return toast.add({ title, description: problem, duration: 0 })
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
    if (!before) return false // gone, so nothing can be decided about it
    if (!changed) return true
    const counts = countPieces(fields.value) // you can type on while the API checks
    const now = await send({ action: 'edit', ...changed })
    if (!now) return false
    keepSteps(now.etag, [...past.value, { parts: toParts(toFields(before)), isSentBack: false }])
    take(now)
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

  /**
   * Your last decision after a save. Until it is through, the fields are locked. Without this,
   * a second click could decide on a letter that you haven't seen.
   */
  async function decide<T>(change: () => Promise<T>): Promise<T | undefined> {
    if (deciding.value) return
    deciding.value = true
    typing.value = undefined
    try {
      return await inTurn(async () => await saveNow() ? await change() : undefined)
    }
    finally { deciding.value = false }
  }

  const undo = () => decide(async () => {
    const before = past.value.at(-1)
    const now = before && await send({ action: 'edit', ...before.parts })
    if (!now) return
    keepSteps(now.etag, past.value.slice(0, -1))
    show(now)
  })

  /** The model writes the letter again. True if it has started. */
  const sendBack = (comment: string) => decide(async () => {
    // The new letter can be worse than this one, so it is a step for "Undo" too.
    const all = [...past.value, { parts: toParts(fields.value), isSentBack: true }]
    const now = await send({ action: 'send_back', text: comment })
    if (now) keepSteps('', all)
    return Boolean(now)
  })

  /**
   * Approves the letter. If the save before it has found a problem that you haven't seen, it
   * stops and answers with its place in `problemsOf()`. The next click approves the letter.
   */
  function approve(): Promise<number | undefined> {
    const clicked = Date.now()
    return decide(async () => {
      const unseen = firstUnseen(letter.value!, key => (shownSince[key] ?? []).filter(time => clicked - time >= LOOK).length)
      if (unseen >= 0) return unseen
      const now = await send({ action: 'approve' })
      if (now?.state.kind === 'exported') keepSteps(now.etag, [])
    })
  }

  /** A normal change, so "Undo" takes it back. */
  function putBack(sentence: string) {
    if (deciding.value) return
    if (!fields.value.some(({ text }) => text.includes(sentence))) fields.value = withSentence(fields.value, sentence)
    return save()
  }

  /** True if the letter is gone for good. */
  async function remove(): Promise<boolean> {
    clearTimeout(timer)
    const problem = await inTurn(() => deleteLetter(runId))
    if (problem) toast.add({ title: 'The letter is still there', description: problem })
    else letter.value = undefined // so nothing of it is saved when you leave the page
    return !problem
  }

  function type(index: number, text: string) {
    fields.value[index]!.text = text
    clearTimeout(timer)
    timer = setTimeout(save, PAUSE)
  }
  function enter(index: number) { typing.value = index }
  function leave() {
    typing.value = undefined
    afterPress(save) // it can make the letter shorter
  }

  useEventListener(window, 'beforeunload', (event) => { if (saving.value || changes()) event.preventDefault() })
  onBeforeUnmount(() => {
    hasLeft = true
    typing.value = undefined
    save()
  })

  return {
    letter, state, fields, isGone, failed, load, saving, deciding, lastStep: computed(() => past.value.at(-1)),
    type, enter, leave, undo, sendBack, approve, putBack, remove,
  }
}
