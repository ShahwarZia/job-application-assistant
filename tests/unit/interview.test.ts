import { expect, test } from 'vitest'
import type { Topic } from '../../app/types'
import { hasNewAnswer, isChanged, isSaved, marksOf, mergeAnswers, mergeSentences, nextTopic, shownTopics, toFacts, toMine, topicTitle, wayToInterview } from '../../app/utils/interview'
import { sentence, topic } from '../data'

/** A topic with these answers, by question. */
const answered = (answers: Record<string, string>, parts: Partial<Topic> = {}) =>
  topic('1', [], { questions: Object.entries(answers).map(([text, answer]) => ({ text, answer, follow_up: false })), ...parts })
const station = (parts: Partial<NonNullable<Topic['station']>>) => topic('1', ['?'], { kind: 'station', station: { kind: 'work', title: 'Entwicklerin', place: 'Muster GmbH', time: '2021 – 2026', lines: [], ...parts } })

test('each kind of topic has its heading', () => {
  expect(topicTitle(station({}))).toEqual({ title: 'Muster GmbH', note: 'Entwicklerin, 2021 – 2026' })
  expect(topicTitle(station({ place: '' }))).toEqual({ title: 'Entwicklerin', note: '2021 – 2026' })
  expect(topicTitle(station({ kind: 'education', title: 'B.Sc.', place: 'Muster Hochschule', time: '' }))).toEqual({ title: 'B.Sc.', note: 'Muster Hochschule' })
  expect(topicTitle(topic('1', ['?'], { kind: 'gap', gap: { start: '04/2020', end: '02/2021' } })).title).toBe('04/2020 to 02/2021')
  expect(topicTitle(topic('1', ['?'], { kind: 'gap', gap: { start: '07/2026', end: null } })).title).toBe('Since 07/2026')
  expect(topicTitle(topic('1', ['?'], { kind: 'skills' })).title).toBe('Your skills')
  expect(topicTitle(topic('1', ['?'])).title).toBe('About you')
})

test('a topic without a question is not shown', () => {
  expect(shownTopics([topic('1', []), topic('2', ['?'])]).map(one => one.id)).toEqual(['2'])
})

test('the next topic is the next open one, and after the last one it starts at the top', () => {
  const topics = [topic('1', ['?']), topic('2', ['?'], { state: 'skipped' }), topic('3', ['?']), topic('4', ['?'], { state: 'done' })]
  expect(nextTopic(topics)?.id).toBe('1')
  expect(nextTopic(topics, '1')?.id).toBe('3')
  expect(nextTopic(topics, '3')?.id).toBe('1')
  expect(nextTopic([topics[0]!], '1')).toBeUndefined()
})

test('spaces around an answer are no change', () => {
  expect(isSaved(answered({ a: 'x', b: '' }), ['x ', '\n'])).toBe(true)
  expect(isSaved(answered({ a: 'x' }), ['x y'])).toBe(false)
  expect(isSaved(answered({ a: 'x' }))).toBe(true) // nothing is typed yet
})

test('what each window has changed alone counts, and a space that I have just typed stays', () => {
  const now = answered({ a: 'x', b: 'theirs', c: 'old' })
  expect(mergeAnswers(answered({ a: 'x', b: '', c: 'old' }), ['x ', '', 'mine'], now)).toEqual({ answers: ['x ', 'theirs', 'mine'], lost: [] })
  expect(mergeAnswers(undefined, undefined, now)).toEqual({ answers: ['x', 'theirs', 'old'], lost: [] })
})

test('if both have changed the same answer, the saved one stays and mine is lost', () => {
  expect(mergeAnswers(answered({ a: 'old' }), [' mine '], answered({ a: 'theirs' }))).toEqual({ answers: ['theirs'], lost: [{ question: 'a', text: 'mine' }] })
  expect(mergeAnswers(answered({ a: 'old' }), ['same '], answered({ a: 'same' }))).toEqual({ answers: ['same '], lost: [] })
  expect(mergeAnswers(answered({ a: 'old' }), [''], answered({ a: 'theirs' }))).toEqual({ answers: ['theirs'], lost: [] }) // there is no text to copy
})

test('an answer goes with its question, and never to another one at the same place', () => {
  expect(mergeAnswers(answered({ a: '', b: '' }), ['for a', 'for b'], answered({ b: '', c: '' }))).toEqual({ answers: ['for b', ''], lost: [{ question: 'a', text: 'for a' }] })
  expect(mergeAnswers(answered({ a: 'x' }), ['x'], answered({ a: 'x', more: '' }))).toEqual({ answers: ['x', ''], lost: [] })
})

test('a topic that is done or gone takes no answer, and only what isn\'t saved is lost', () => {
  const seen = answered({ a: 'saved', b: '' })
  const lost = [{ question: 'b', text: 'mine' }]
  expect(mergeAnswers(seen, ['saved', 'mine'], answered({ a: '', b: '' }, { state: 'done' }))).toEqual({ answers: ['', ''], lost })
  expect(mergeAnswers(seen, ['saved', 'mine'], undefined)).toEqual({ answers: [], lost })
})

const MARK = { words: '30 Minuten', reason: '30 is not in your answers' }

test('a sentence with a mark has no tick, and it gets none if I change the marked words', () => {
  expect(toMine(sentence('Ich lerne gern.', [1])).taken).toBe(true)
  const mine = toMine(sentence('Das spart 30 Minuten.', [1], { marks: [MARK] }))
  expect(marksOf(mine)).toEqual([MARK])
  mine.text = 'Das spart Zeit.'
  expect(marksOf(mine)).toEqual([])
  expect(mine.taken).toBe(false)
})

test('a mark about the whole sentence goes with the first change', () => {
  const mine = toMine(sentence('Ich lerne gern.', [], { marks: [{ words: '', reason: 'why' }] }))
  expect(marksOf(mine)).toHaveLength(1)
  expect(marksOf({ ...mine, text: 'Ich lerne sehr gern.' })).toEqual([])
})

test('my changes stay with the sentences that are still there', () => {
  const [a, b, c] = [sentence('A', [1]), sentence('B', [2]), sentence('C', [2])]
  const mine = [a, b].map(toMine)
  mine[1]!.text = 'My B'
  mine[1]!.taken = false
  expect(mergeSentences(mine, [b, c]).map(({ text, taken }) => [text, taken])).toEqual([['My B', false], ['C', true]])
})

test('another text or place is a change, and a tick is none', () => {
  const mine = toMine(sentence('A', [1]))
  expect(isChanged({ ...mine, taken: false })).toBe(false)
  expect(isChanged({ ...mine, text: 'B' })).toBe(true)
  expect(isChanged({ ...mine, place: { kind: 'education', employer: '' } })).toBe(true)
})

test('only sentences with a tick and a text become facts, each in one line', () => {
  const all = [sentence(' A\nB ', [1]), sentence('C', [1]), sentence('  ', [1])].map(toMine)
  all[1]!.taken = false
  expect(toFacts(all)).toEqual([{ text: 'A B', place: { kind: 'about_me', employer: '' } }])
})

test('an answer is new if the AI hasn\'t read it, and after a reload only one that it has asked for', () => {
  const asked = answered({ a: 'x', b: '' }, { sentences: [sentence('A', [1])] })
  expect(hasNewAnswer(asked, ['x ', ''], ['x', ''])).toBe(false)
  expect(hasNewAnswer(asked, ['x', 'y'], ['x', ''])).toBe(true)
  expect(hasNewAnswer(asked, ['', ''], ['x', ''])).toBe(false) // less is nothing new
  expect(hasNewAnswer(asked, ['x', 'y'])).toBe(false)
  asked.questions[1]!.follow_up = true
  expect(hasNewAnswer(asked, ['x', 'y'])).toBe(true)
  asked.sentences.push(sentence('B', [2]))
  expect(hasNewAnswer(asked, ['x', 'y'])).toBe(false)
})

test('the way to the interview says how far I am', () => {
  expect(wayToInterview([])).toBe('Start the interview')
  expect(wayToInterview([topic('a', ['A?'], { state: 'done' }), topic('b', ['B?'])])).toBe('Go on with the interview')
  expect(wayToInterview([topic('a', ['A?'], { state: 'done' }), topic('b', ['B?'], { state: 'skipped' })])).toBe('Open the interview')
})
