import { expect, test } from 'vitest'
import { adLines, jobNote, markWords } from '../../app/utils/ad'
import { job } from '../answers'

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

test('the line below the title says how well the job fits', () => {
  expect(jobNote(job('1'))).toBe('Muster GmbH, 2 of your skills')
  expect(jobNote(job('1', { skill_hits: [] }))).toBe('Muster GmbH, none of your skills')
  expect(jobNote(job('1', { languages: [{ language: 'English', required_level: 'C2', optional: false, verdict: 'gap' }] }))).toBe('Muster GmbH, asks for better English')
})
