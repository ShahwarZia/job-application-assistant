import type { FoundJob, Profile, UsedSearch } from '~/types'
import { MAX_WORDS } from './search'

/** What you can change on the page My data. The rest of the profile comes only from your CV. */
const FIELDS = ['skills', 'search_terms', 'city', 'radius_km', 'languages'] as const satisfies (keyof Profile)[]
const isEqual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const copy = (profile: Profile): Profile => JSON.parse(JSON.stringify(profile))

export const hasChanges = (saved: Profile, mine: Profile) => FIELDS.some(field => !isEqual(saved[field], mine[field]))

/**
 * Your changes on top of a profile that is newer than the one you have started with. So a change
 * from another window stays, unless you have changed the same field.
 */
export function moveChanges(saved: Profile, mine: Profile, newer: Profile): Profile {
  const changed = FIELDS.filter(field => !isEqual(saved[field], mine[field])).map(field => [field, mine[field]])
  return copy({ ...newer, ...Object.fromEntries(changed) })
}

/**
 * Your skills in an ad, in the order of your profile. The API stores them with the last search
 * and never sorts them again. A skill that you have removed is gone at once, but a new one needs
 * a new search, because only that compares it with the ads.
 */
export function sortSkills(found: string[], mine?: string[]): string[] {
  if (!mine) return found
  const known = new Set(found.map(skill => skill.toLowerCase()))
  return mine.filter(skill => known.has(skill.toLowerCase()))
}

type SearchValues = Pick<UsedSearch, 'search_terms' | 'where' | 'radius_km'>
/** The same words in another order are the same search, as for the API. */
const keyOf = ({ search_terms: words, where, radius_km: radius }: SearchValues) =>
  JSON.stringify([[...new Set(words.map(word => word.toLowerCase()))].sort(), where.toLowerCase(), radius])

/** Why the found jobs don't fit to your new profile, or '' if they do. `before` is null if you had none. */
export function whySearchAgain(before: Profile | null, now: Profile, last?: UsedSearch | null): string {
  if (!last) return '' // nothing is found yet, so the app searches by itself
  // Words that you have typed on the page Jobs have nothing to do with your profile.
  const search = { search_terms: now.search_terms.slice(0, MAX_WORDS), where: now.city ?? '', radius_km: now.radius_km }
  if (!last.is_own && keyOf(last) !== keyOf(search)) return 'The jobs are still from the old search.'
  if (!before) return ''
  const isNew = now.skills.some(skill => !sortSkills([skill], before.skills).length)
  if (isNew || !isEqual(before.languages, now.languages)) return 'Only a new search compares the jobs with your new skills and languages.'
  return ''
}

/** A job as the page shows it. */
export const withMySkills = (job: FoundJob, mine?: string[]): FoundJob => ({ ...job, skill_hits: sortSkills(job.skill_hits, mine) })
