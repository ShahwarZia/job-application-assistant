import { expect, test } from 'vitest'
import { adLines, markSentences, markWords } from '../../app/utils/ad'

const marked = (text: string, words: string[]) => markWords(text, words).filter(piece => piece.marked).map(piece => piece.text)

test('an ad has headings, list items and texts, and its title is left out', () => {
  expect(adLines('Entwickler (m/w/d)\nWir bauen Webshops.\n\nIhre Aufgaben\n- Sie bauen Tests\n• Sie helfen')).toEqual([
    { kind: 'text', text: 'Wir bauen Webshops.' },
    { kind: 'heading', text: 'Ihre Aufgaben' },
    { kind: 'item', text: 'Sie bauen Tests' },
    { kind: 'item', text: 'Sie helfen' },
  ])
})

test('a long line without a full stop is a text', () => {
  expect(adLines(`Titel\n${'Wort '.repeat(12)}`)[0]!.kind).toBe('text')
})

test('words with special characters are found', () => {
  expect(marked('Wir nutzen C++, Node.js und C++.', ['C++', 'Node.js'])).toEqual(['C++', 'Node.js', 'C++'])
  expect(marked('NodeXjs', ['Node.js'])).toEqual([])
})

test('a part of a longer word is not marked, also next to an umlaut', () => {
  expect(marked('JavaScript, Java, Javaübung, übJava, Java2', ['Java'])).toEqual(['Java'])
})

test('the longer skill wins, and small letters and line breaks count for nothing', () => {
  expect(marked('vue\n3 und Vue', ['Vue', 'Vue 3'])).toEqual(['vue\n3', 'Vue'])
})

test('no text gets lost', () => {
  const text = 'Mit Vue 3 und TypeScript.'
  for (const words of [[], [''], ['Vue 3', 'TypeScript']]) expect(markWords(text, words).map(piece => piece.text).join('')).toBe(text)
})

test('a sentence is marked in its line, also if the ad has broken it over two', () => {
  const marks = (lines: string[], sentence: string) => markSentences(lines, [sentence]).map(pieces => pieces.filter(piece => piece.marked).map(piece => piece.text))
  expect(marks(['Ihr Profil', 'Sehr gutes Deutsch. Freude am Team.'], 'Sehr gutes Deutsch.')).toEqual([[], ['Sehr gutes Deutsch.']])
  expect(marks(['Wir bauen. Sie sprechen sehr gutes', 'Deutsch (C1). Sie helfen.'], 'Sie sprechen sehr gutes Deutsch (C1).')).toEqual([['Sie sprechen sehr gutes'], ['Deutsch (C1).']])
  expect(marks(['Sie sprechen sehr gutes Deutsch'], 'Sie sprechen sehr gu…')).toEqual([['Sie sprechen sehr']]) // cut by the API
  expect(markSentences(['a', '', 'b'], [''])).toEqual([[{ text: 'a', marked: false }], [], [{ text: 'b', marked: false }]])
})
