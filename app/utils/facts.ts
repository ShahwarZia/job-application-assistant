import type { Career, Place, SavedFact } from '~/types'

export const MAX_FACT = 400 // characters. The API takes no more, because a letter needs short facts

export const placeKey = ({ kind, employer }: Place) => `${kind}:${employer}`
export const placeLabel = ({ kind, employer }: Place) =>
  ({ work: employer, own_project: 'Own projects', education: 'Education', about_me: 'About you' })[kind]

/** Without the legal form and the city, as the API compares companies: "Muster Web" for "Muster Web GmbH, Berlin". */
const shortName = (company: string) =>
  (company.split(/[,(]|\s(?:g?GmbH|mbH|AG|KG|KGaA|OHG|GbR|SE|UG|eG|e\. ?V|e\. ?K|Inc|Ltd|LLC)(?![\p{L}\p{N}])/iu)[0]!.trim() || company).toLowerCase()

/** Each place once, in the order in which it comes first. */
export const eachOnce = (places: Place[]) => [...new Map(places.map(place => [placeKey(place), place])).values()]

/**
 * Where a fact can belong: your employers, and the three other places. An employer that has facts
 * keeps the name that it has there. With the name from the CV, it would stand in me.toml twice.
 */
export function placesOf(facts: SavedFact[], career: Career | null): Place[] {
  const known = eachOnce(facts.map(fact => fact.place).filter(place => place.kind === 'work'))
  const names = new Set(known.map(place => shortName(place.employer)))
  const jobs = (career?.stations ?? []).filter(station => station.kind === 'work')
    // A CV sometimes names no company, for example for a freelancer. Then the API takes the title.
    .map((station): Place => ({ kind: 'work', employer: station.place || station.title }))
    .filter(place => !names.has(shortName(place.employer)))
  const others = (['own_project', 'education', 'about_me'] as const).map((kind): Place => ({ kind, employer: '' }))
  return eachOnce([...known, ...jobs, ...others])
}

/** The facts after a change or with a new one. At another place it comes last, as in the file. */
export function withFact(facts: SavedFact[], now: SavedFact): SavedFact[] {
  const old = facts.find(fact => fact.id === now.id)
  if (old && placeKey(old.place) === placeKey(now.place)) return facts.map(fact => fact === old ? now : fact)
  return [...facts.filter(fact => fact !== old), now]
}
