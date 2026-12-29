import type { UsedSearch } from '~/types'
import { dayOf } from './letter'

export const MAX_WORDS = 4 // the API takes no more, because each word is a search of its own

type Values = Pick<UsedSearch, 'search_terms' | 'where' | 'radius_km'>

/** A search in one line, for example "Vue or Python within 25 km of Kiel". */
export function searchText({ search_terms: words, where, radius_km: radius }: Values): string {
  const all = [words.slice(0, -1).join(', '), words.at(-1)].filter(Boolean).join(' or ')
  return `${all} ${radius ? `within ${radius} km of` : 'in'} ${where}`
}

/** The steps to choose from. The search can come from the terminal with another one, so yours is always there. */
export const radiusSteps = (yours: number) => [...new Set([0, 10, 25, 50, 75, 100, yours])].sort((a, b) => a - b)
  .map(km => ({ value: km, label: km ? `within ${km} km` : 'only in the city' }))

/** What has to change before the API takes the search, and in which field. */
export function whatIsMissing(words: string[], where: string): { field: 'words' | 'place', text: string } | undefined {
  if (!words.length) return { field: 'words', text: 'The search needs at least one word.' }
  if (words.some(word => word.trim().length < 2)) return { field: 'words', text: 'Each word needs at least two letters.' }
  if (where.trim().length < 2) return { field: 'place', text: 'The search needs a place.' }
}

/** For example "today at 08:10", "yesterday at 18:30" or "on 24 December". */
export function whenText(time: string, now: Date): string {
  const then = new Date(time)
  const midnight = (day: Date) => new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime()
  const days = Math.round((midnight(now) - midnight(then)) / 86_400_000) // rounded: a day can have 23 hours
  if (days > 1) return `on ${dayOf(time, now)}`
  return `${days === 1 ? 'yesterday' : 'today'} at ${then.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
}
