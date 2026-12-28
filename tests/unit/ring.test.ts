import { expect, test } from 'vitest'
import { frontOf, visibleCards } from '../../app/utils/ring'

const ids = ['a', 'b', 'c', 'd', 'e']

test('the ring starts at the front card and ends with the one before it', () => {
  expect(visibleCards(ids, 'a', 6)).toEqual(['a', 'b', 'c', 'd', 'e'])
  expect(visibleCards(ids, 'c', 6)).toEqual(['c', 'd', 'e', 'a', 'b'])
})

test('of too many cards, the one before the front card always stays', () => {
  expect(visibleCards(ids, 'a', 4)).toEqual(['a', 'b', 'c', 'e'])
  expect(visibleCards(ids, 'd', 4)).toEqual(['d', 'e', 'a', 'c'])
})

test('an empty column shows nothing', () => {
  expect(visibleCards([], undefined, 6)).toEqual([])
  expect(frontOf([])).toBeUndefined()
})

test('the card that you have picked stays in front, also if new ones come', () => {
  expect(frontOf(ids)).toBe('a')
  expect(frontOf(['new', ...ids], { id: 'c', order: ids })).toBe('c')
})

test('if the front card leaves, the one behind it takes its place', () => {
  expect(frontOf(['a', 'b', 'd', 'e'], { id: 'c', order: ids })).toBe('d')
  expect(frontOf(['a', 'b', 'e'], { id: 'c', order: ids })).toBe('e')
  expect(frontOf(['a', 'b'], { id: 'e', order: ids })).toBe('a')
})

test('after a search that brings only other jobs, the first one is in front', () => {
  expect(frontOf(['x', 'y'], { id: 'c', order: ids })).toBe('x')
})
