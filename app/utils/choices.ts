import type { Career, DraftProfile, Profile, Station } from '~/types'
import { MAX_WORDS } from './search'

type Lists = Pick<Profile, 'search_terms' | 'skills' | 'roles' | 'education' | 'languages'> & Pick<Career, 'stations'>
export type ListName = keyof Lists
export type Entry = Lists[ListName][number]
/** What is in your files now. Null if you don't have this file yet. */
export interface SavedData { profile: Profile | null, career: Career | null }

/** One entry to choose. `old` is what it takes the place of, `isGone` means that only your saved data has it. */
export interface Choice { list: ListName, entry: Entry, old?: Entry, isGone?: boolean, taken: boolean }

export const LISTS = ['search_terms', 'skills', 'stations', 'roles', 'education', 'languages'] as const satisfies ListName[]
/** The API takes no more. */
export const LIMITS: Record<ListName, number> = { search_terms: 10, skills: 40, stations: 20, roles: 10, education: 5, languages: 6 }
const NAMES: Record<ListName, string> = { search_terms: 'job titles', skills: 'skills', stations: 'entries for the interview', roles: 'jobs', education: 'degrees', languages: 'languages' }

/** The API compares in the same way: "TypeScript" and "typescript" are equal, and all dashes too. */
const plain = (text: string) => text.normalize('NFKC').replace(/[\u2010-\u2015\u2212]/g, '-').toLowerCase().split(/\s+/).filter(Boolean).join(' ')
const isEqual = (a: Entry, b: Entry) => plain(JSON.stringify(a)) === plain(JSON.stringify(b))

const startOf = (entry: Exclude<Entry, string>) => 'time' in entry ? entry.time.match(/\d{4}/)?.[0] : 'start_year' in entry ? entry.start_year : undefined

/** The same job with another end, or the same language with another level. */
function isSame(a: Entry, b: Entry): boolean {
  if (typeof a === 'string' || typeof b === 'string') return false
  if ('language' in a || 'language' in b) return 'language' in a && 'language' in b && plain(a.language) === plain(b.language)
  return plain(a.title) === plain(b.title) && (startOf(a) ?? null) === (startOf(b) ?? null)
}

/** The same, but one of the two has no year, because a CV can leave it out. */
const isLikely = (a: Entry, b: Entry) => typeof a !== 'string' && typeof b !== 'string' && 'title' in a && 'title' in b
  && plain(a.title) === plain(b.title) && !(startOf(a) && startOf(b))

const findPlace = (entries: readonly Entry[], ...rules: ((entry: Entry) => boolean)[]) =>
  rules.reduce((at, rule) => at < 0 ? entries.findIndex(rule) : at, -1)

/**
 * What you choose from. The API compares nothing with a file that you don't have yet: then all
 * of the answer is new. The profile and the career are two files, so check both on their own.
 */
export function choicesOf({ profile, career, ...draft }: DraftProfile, has: { profile: boolean, career: boolean }): Choice[] {
  const found: Partial<Lists> = {
    ...(has.profile ? draft.new : profile),
    stations: (has.career ? career?.new : career?.career.stations) ?? [],
  }
  const gone: Partial<Lists> = { ...draft.gone, stations: career?.gone ?? [] }
  return LISTS.flatMap((list) => {
    const left: Entry[] = [...gone[list] ?? []]
    const fresh = (found[list] ?? []).map((entry): Choice => {
      const at = findPlace(left, old => isSame(old, entry), old => isLikely(old, entry))
      return { list, entry, old: at < 0 ? undefined : left.splice(at, 1)[0], taken: true }
    })
    return [...fresh, ...left.map((entry): Choice => ({ list, entry, isGone: true, taken: true }))]
  })
}

/**
 * One list as it is after your choices. `saved` is what the file has now, and that can be more
 * than the AI was compared with: you can have changed it meanwhile. So all that you haven't been
 * asked about stays, nothing comes in twice, and the same choices again change nothing.
 */
export function chosen<T extends Entry>(saved: readonly T[], choices: Choice[]): T[] {
  const all: T[] = [...saved]
  for (const { entry, old, isGone, taken } of choices) {
    if (isGone) {
      const at = taken ? -1 : findPlace(all, one => isEqual(one, entry))
      if (at >= 0) all.splice(at, 1)
    }
    else if (taken) {
      const at = findPlace(all, one => Boolean(old) && isEqual(one, old!), one => isEqual(one, entry), one => (Boolean(old) || typeof entry !== 'string' && 'language' in entry) && isSame(one, entry))
      if (at < 0) all.push(entry as T)
      else if (typeof entry !== 'string') all[at] = entry as T // your own spelling of a word stays
    }
  }
  return all
}

export function afterChoices({ profile, career }: SavedData, choices: Choice[]): Lists {
  const of = <T extends Entry>(list: ListName, saved: readonly T[] = []) => chosen(saved, choices.filter(choice => choice.list === list))
  return {
    search_terms: of('search_terms', profile?.search_terms), skills: of('skills', profile?.skills), roles: of('roles', profile?.roles),
    education: of('education', profile?.education), languages: of('languages', profile?.languages), stations: of('stations', career?.stations),
  }
}

/**
 * The jobs and projects that you have saved already and are not asked about. The page names them,
 * or it would look as if the interview asks only about the new ones.
 */
export const unchangedStations = (saved: Career | null, choices: Choice[]): Station[] =>
  (saved?.stations ?? []).filter(station => !choices.some(({ entry, old }) => isEqual(entry, station) || (old && isEqual(old, station))))

/** Why the API would not take it, or ''. */
export function whyNotSaved(lists: Partial<Lists> & Pick<Lists, 'search_terms'>, city: string): string {
  if (!lists.search_terms.length) return 'The search needs at least one job title.'
  if (lists.search_terms.some(title => title.trim().length < 2)) return 'Each job title needs at least two letters.'
  const count = (list: ListName) => lists[list]?.length ?? 0
  const full = LISTS.find(list => count(list) > LIMITS[list])
  if (full) return `${count(full)} ${NAMES[full]} are too many, ${LIMITS[full]} fit. Take away some.`
  return city.trim().length < 2 ? 'The search needs a city.' : ''
}

/** The search takes only the first ones of your profile. */
export const searchNote = (terms: number) => terms > MAX_WORDS ? 'The app searches for the first four. You can sort them on My data.' : ''

export function entryText(entry: Entry): { title: string, note: string } {
  if (typeof entry === 'string') return { title: entry, note: '' }
  if ('language' in entry) return { title: entry.language, note: entry.level ?? '' }
  if ('time' in entry) return { title: entry.title, note: [entry.place, entry.time].filter(Boolean).join(', ') }
  const { title, start_year: start, end_year: end } = entry
  if (!start && !end) return { title, note: '' }
  return { title, note: start === end ? `${start}` : `${start ?? ''} to ${end ?? 'today'}`.trim() }
}

export const linesOf = (entry?: Entry) => (entry as Partial<Station> | undefined)?.lines ?? []

/** The lines that you lose if the new entry takes the place of the old one. */
export function lostLines({ entry, old }: Choice): string[] {
  const kept = plain(linesOf(entry).join(' '))
  return linesOf(old).filter(line => !kept.includes(plain(line)))
}

/** Why the app has left out something that the AI wrote. Without a value, it could be a contact detail. */
export function leftOutText({ field, value, reason }: DraftProfile['left_out'][number]): string {
  const name = NAMES[field as ListName] ?? NAMES.stations
  return `${value ?? `One of the ${name}`}: ${reason}`
}
