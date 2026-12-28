import type { Fact, Letter, LetterParagraph } from '~/types'

/**
 * A part of the letter as it stands on the paper. The company and the subject come first,
 * and they have no facts. `reference` is the second line of the subject, which isn't bold.
 */
export type Field = LetterParagraph & { kind: 'recipient' | 'subject' | 'reference' | 'text' }

export function toFields(letter: Letter): Field[] {
  const heading = (kind: Field['kind'], lines: string[]): Field => ({ kind, text: lines.join('\n'), facts: [], problems: [] })
  return [
    heading('recipient', letter.recipient),
    heading('subject', letter.subject.slice(0, 1)),
    heading('reference', letter.subject.slice(1)),
    ...letter.paragraphs.map(paragraph => ({ ...paragraph, kind: 'text' as const })),
  ]
}

/** The words to underline. A problem without words is about the whole paragraph. */
export const wrongWords = ({ text, problems }: LetterParagraph) => problems.map(problem => problem.words || text)

/** Where a fact is from. Only your languages have no place. */
export function placeName({ place }: Fact): string {
  if (!place) return 'Languages'
  return { work: place.employer, own_project: 'Own project', education: 'Education', about_me: 'About you', typed: 'Typed by you' }[place.kind]
}

/** The facts behind a paragraph, those of one place together, so that its name stands there once. */
export function factsByPlace(ids: string[], facts: Letter['facts']) {
  const places = new Map<string, { id: string, text: string }[]>()
  for (const id of ids) {
    const fact = facts[id]
    if (!fact) continue
    const name = placeName(fact)
    places.set(name, [...places.get(name) ?? [], { id, text: fact.text }])
  }
  return [...places].map(([name, own]) => ({ name, facts: own }))
}
