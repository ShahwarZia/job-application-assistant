import type { NewFact, Place, Sentence, Station, Topic } from '~/types'
import { placeKey } from './facts'

/** An employer says more than the job title, but a CV sometimes names none. */
export const stationName = ({ kind, title, place }: Station) => kind === 'work' && place ? place : title

/** The heading of a topic, and what stands below it. */
export function topicTitle({ kind, station, gap }: Topic): { title: string, note: string } {
  if (kind === 'station' && station) {
    const title = stationName(station)
    return { title, note: [title === station.title ? station.place : station.title, station.time].filter(Boolean).join(', ') }
  }
  if (kind === 'gap' && gap) return { title: gap.end ? `${gap.start} to ${gap.end}` : `Since ${gap.start}`, note: 'Your CV says nothing about this time. You don\'t have to explain it.' }
  if (kind === 'skills') return { title: 'Your skills', note: 'Only from your list of skills. Where did you use them?' }
  return { title: 'About you', note: 'For the first lines of your letters.' }
}

/** Your facts can say all of a station already. Then the AI has no question, and there is nothing to show. */
export const shownTopics = (topics: Topic[]) => topics.filter(topic => topic.questions.length || topic.sentences.length)

/** The next one that needs you, after the one that you are done with. At the end it starts again at the top. */
export function nextTopic(topics: Topic[], id?: string): Topic | undefined {
  const at = topics.findIndex(topic => topic.id === id)
  return [...topics.slice(at + 1), ...topics.slice(0, at + 1)].find(topic => topic.state === 'open' && topic.id !== id)
}

/** The button on My data that leads to the interview. */
export const wayToInterview = (topics: Topic[]) => !topics.length ? 'Start the interview' : nextTopic(topics) ? 'Go on with the interview' : 'Open the interview'

/** The API saves an answer without the spaces around it, so they are no change. */
export const isSaved = (topic: Topic, typed?: string[]) => !typed || topic.questions.every(({ answer }, i) => answer === typed[i]?.trim())

/**
 * Your fields when a topic comes from the API, because another window can have changed it.
 *
 * `seen` is the topic as it was when you began to type, `typed` what stands in your fields, and `now`
 * what is saved. It compares the text of the questions: the API only counts the answers, so after a
 * new CV it would take yours for other questions.
 *
 * What only one window has changed counts. If both have changed the same answer, the saved one stays
 * and yours is in `lost`.
 */
export function mergeAnswers(seen: Topic | undefined, typed: string[] | undefined, now: Topic | undefined) {
  const answers = now?.questions.map(question => question.answer) ?? []
  const lost: { question: string, text: string }[] = []
  seen?.questions.forEach((before, i) => {
    const text = typed?.[i] ?? before.answer
    const mine = text.trim()
    // A topic that is done takes no answer any more.
    const at = now && now.state !== 'done' ? now.questions.findIndex(question => question.text === before.text) : -1
    const isMine = mine !== before.answer
    if (at >= 0 && (answers[at] === mine || (isMine && answers[at] === before.answer))) answers[at] = text // with the space that you have just typed
    else if (isMine && mine) lost.push({ question: before.text, text: mine })
  })
  return { answers, lost }
}

/**
 * A sentence of the AI while you check it. `first` is its text as the AI has written it, so your
 * changes find their sentence again. `place` is yours too, and `firstPlace` the one of the AI.
 */
export interface MySentence {
  first: string
  firstPlace: Place
  text: string
  place: Place
  taken: boolean // it has a tick, so it becomes a fact
  questions: number[] // whose answers it comes from. The first one is 1
  marks: Sentence['marks']
}

/** With a mark, it has no tick: something that you have never said must not become a fact by a quick click. */
export const toMine = ({ text, place, questions, marks }: Sentence): MySentence =>
  ({ first: text, firstPlace: place, text, place, taken: !marks.length, questions, marks })

/** Your changes stay with each sentence that is still there. The API deletes those whose answer has changed. */
export const mergeSentences = (mine: MySentence[], now: Sentence[]) => now.map(sentence => mine.find(one => one.first === sentence.text) ?? toMine(sentence))

export const isChanged = ({ text, first, place, firstPlace }: MySentence) => text !== first || placeKey(place) !== placeKey(firstPlace)

/** A mark counts as long as its words are there. Without words, it is about the whole sentence. */
export const marksOf = ({ text, first, marks }: MySentence) => marks.filter(({ words }) => words ? text.includes(words) : text === first)

/** What "Save" sends. In one line, as the API keeps a fact. */
export const toFacts = (sentences: MySentence[]): NewFact[] => sentences.map(({ taken, text, place }) => ({ taken, text: text.replace(/\s+/g, ' ').trim(), place }))
  .filter(({ taken, text }) => taken && text).map(({ text, place }) => ({ text, place }))

/**
 * An answer that the AI hasn't read yet. `read` is what it has read for these sentences. After a
 * reload nobody knows that, and then only an answer to a question that it has asked back counts.
 */
export const hasNewAnswer = (topic: Topic, typed: string[], read?: string[]) => topic.questions.some(({ follow_up: isMore }, i) => {
  const answer = typed[i]?.trim()
  return Boolean(answer) && (read ? answer !== read[i] : isMore && !topic.sentences.some(sentence => sentence.questions.includes(i + 1)))
})
