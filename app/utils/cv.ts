import type { CvPiece } from '~/types'

/** Neighbours that are both hidden, or both not, become one piece. Empty ones go. */
function join(pieces: CvPiece[]): CvPiece[] {
  const joined: CvPiece[] = []
  for (const { text, hidden } of pieces) {
    const last = joined.at(-1)
    if (!text) continue
    if (last?.hidden === hidden) last.text += text
    else joined.push({ text, hidden })
  }
  return joined
}

/** Hides what you have marked. The positions count in the whole text of the CV, as JavaScript counts. */
export function hidePart(pieces: CvPiece[], start: number, end: number): CvPiece[] {
  const text = pieces.map(piece => piece.text).join('')
  // A double click marks the space behind the word too, and a triple click the end of the line.
  while (start < end && /\s/.test(text[start]!)) start++
  while (end > start && /\s/.test(text[end - 1]!)) end--
  let at = 0
  return join(pieces.flatMap(({ text, hidden }) => {
    const [from, to] = [start - at, end - at].map(place => Math.min(Math.max(place, 0), text.length)) as [number, number]
    at += text.length
    return [{ text: text.slice(0, from), hidden }, { text: text.slice(from, to), hidden: true }, { text: text.slice(to), hidden }]
  }))
}

export const showPiece = (pieces: CvPiece[], index: number) =>
  join(pieces.map((piece, i) => i === index ? { ...piece, hidden: false } : piece))

/** Only this goes to the AI. A space, so that the words around a hidden part don't become one. */
export const visibleText = (pieces: CvPiece[]) => pieces.map(({ text, hidden }) => hidden ? ' ' : text).join('')
