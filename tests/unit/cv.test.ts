import { expect, test } from 'vitest'
import { hidePart, showPiece, visibleText } from '../../app/utils/cv'

// An emoji has two characters in JavaScript and one in Python.
const cv = [{ text: 'Erika 🎨', hidden: true }, { text: '\nLives in Köln, likes Vue', hidden: false }]
const text = cv.map(piece => piece.text).join('')
const mark = (part: string) => [text.indexOf(part), text.indexOf(part) + part.length] as const

test('what is marked gets hidden, without the spaces around it', () => {
  const now = hidePart(cv, ...mark(' Köln'))
  expect(now.map(piece => piece.text)).toEqual(['Erika 🎨', '\nLives in ', 'Köln', ', likes Vue'])
  expect(visibleText(now)).toBe(' \nLives in  , likes Vue')
  expect(showPiece(now, 2)).toEqual(cv)
})

test('a mark can go over a hidden part, and over the whole text', () => {
  expect(hidePart(cv, ...mark('🎨\nLives')).map(piece => piece.text)).toEqual(['Erika 🎨\nLives', ' in Köln, likes Vue'])
  expect(hidePart(cv, 0, text.length)).toEqual([{ text, hidden: true }])
})

test('a mark of only spaces, or of what is hidden already, changes nothing', () => {
  expect(hidePart(cv, ...mark('\n'))).toEqual(cv)
  expect(hidePart(cv, ...mark('Erika'))).toEqual(cv)
})

test('the pieces from before are not changed', () => {
  const before = structuredClone(cv)
  hidePart(cv, 0, text.length)
  showPiece(cv, 0)
  expect(cv).toEqual(before)
})
