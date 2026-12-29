import type { Fact, Letter, LetterParagraph, LetterState } from '~/types'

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

/** The paragraphs in a field. An empty line makes two of one, and an empty field has none. */
const pieces = (text: string) => text.split(/\n\s*\n/).map(piece => piece.trim()).filter(Boolean)
const lines = (text: string) => text.split('\n').map(line => line.trim()).filter(Boolean)

/** How many paragraphs each field has become after a change. */
export const countPieces = (fields: Field[]) => fields.map(({ kind, text }) => kind === 'text' ? pieces(text).length : 0)

/** What stands in the fields, as an `edit` sends it. */
export function toParts(fields: Field[]) {
  const linesOf = (kind: Field['kind']) => fields.filter(field => field.kind === kind).flatMap(field => lines(field.text))
  return {
    recipient: linesOf('recipient'),
    subject: [...linesOf('subject'), ...linesOf('reference')],
    text: fields.filter(({ kind }) => kind === 'text').flatMap(({ text }) => pieces(text)).join('\n\n'),
  }
}
export type Parts = ReturnType<typeof toParts>

/**
 * Only what is different, or null. An empty subject or text is left out too: the API refuses
 * the one and takes the other for "no change".
 */
export function difference(now: Parts, before: Parts): Partial<Parts> | null {
  const isOther = (key: keyof Parts) => JSON.stringify(now[key]) !== JSON.stringify(before[key])
  const changed: Partial<Parts> = {}
  if (isOther('recipient')) changed.recipient = now.recipient
  if (now.subject.length && isOther('subject')) changed.subject = now.subject
  if (now.text && isOther('text')) changed.text = now.text
  return Object.keys(changed).length ? changed : null
}

/** The fields that you have changed and that aren't saved, as a text that you can copy. */
export function unsavedText(fields: Field[], saved: Letter): string {
  const known = new Set(toFields(saved).map(field => field.text))
  return fields.filter(({ text }) => text.trim() && !known.has(text)).map(field => field.text).join('\n\n')
}

/** The problems from top to bottom. The last ones are about the whole letter and have no paragraph. */
export function problemsOf(letter: Letter) {
  return [
    ...letter.paragraphs.flatMap(({ problems }, paragraph) => problems.map(({ words, reason }) => ({ key: `${words}: ${reason}`, paragraph }))),
    ...letter.problems.map(problem => ({ key: problem, paragraph: undefined })),
  ]
}

/**
 * The place of the first problem in `problemsOf()` that you haven't seen, or -1. `seen` says how often you have seen one with this
 * key, because the same wrong year can also come into a second paragraph.
 */
export function firstUnseen(letter: Letter, seen: (key: string) => number): number {
  const found: Record<string, number> = {}
  return problemsOf(letter).findIndex(({ key }) => (found[key] = (found[key] ?? 0) + 1) > seen(key))
}

/**
 * Puts a sentence of yours back into the letter: to the end of the last paragraph that uses a
 * fact. The very last one is the greeting. Without such a paragraph, it gets its own one above
 * the last two, which are the invitation and the greeting. The API doesn't say which they are.
 */
export function withSentence(fields: Field[], sentence: string): Field[] {
  const at = fields.findLastIndex(({ kind, facts }) => kind === 'text' && facts.length)
  if (at >= 0) return fields.map((field, index) => index === at ? { ...field, text: `${field.text.trimEnd()} ${sentence}` } : field)
  const salutation = fields.findIndex(({ kind }) => kind === 'text')
  return fields.toSpliced(Math.max(salutation + 1, fields.length - 2), 0, { kind: 'text', text: sentence, facts: [], problems: [] })
}

/** While a letter is written, or after its approval, nobody can change it. */
export const isBusy = (state: LetterState) => state.kind === 'writing' || state.kind === 'queued'
export const isLocked = (state: LetterState) => isBusy(state) || state.kind === 'exported'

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
