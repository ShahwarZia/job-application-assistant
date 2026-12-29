export interface AdLine { kind: 'heading' | 'item' | 'text', text: string }
export interface Piece { text: string, marked: boolean }

const BULLET = /^[-–•*·]\s+/

/** The lines of an ad. It is plain text, so a short line without an end must be a heading. */
export function adLines(adText: string): AdLine[] {
  const [, ...lines] = adText.split('\n') // the first line is the title
  return lines.map(line => line.trim()).filter(Boolean).map((line) => {
    if (BULLET.test(line)) return { kind: 'item', text: line.replace(BULLET, '') }
    return { kind: line.length < 50 && !/[.!?,;]$/.test(line) ? 'heading' : 'text', text: line }
  })
}

/** Cuts a text into pieces, so that the page can mark certain words in it. */
export function markWords(text: string, words: string[]): Piece[] {
  const patterns = words.filter(Boolean)
    .sort((a, b) => b.length - a.length) // so "Vue 3" wins over "Vue"
    .map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'))
  if (!patterns.length) return [{ text, marked: false }]
  // Not \b: it finds no end after "C++", and it takes the "ü" for the end of a word.
  const found = new RegExp(`(?<![\\p{L}\\p{N}])(${patterns.join('|')})(?![\\p{L}\\p{N}])`, 'giu')
  // split() with a group gives the text and the found words in turns.
  return text.split(found).map((part, index) => ({ text: part, marked: index % 2 === 1 })).filter(piece => piece.text)
}

/**
 * Marks sentences in the lines of an ad, and answers with the pieces of each line. Some ads
 * break a sentence over two lines. The API has joined them again, so one line alone would not
 * have the whole sentence. It cuts a very long one, which then ends with "…".
 */
export function markSentences(lines: string[], sentences: string[]): Piece[][] {
  const whole = sentences.map(sentence => sentence.replace(/\s*\S*…$/, '')) // the last word can be cut too
  const result: Piece[][] = [[]]
  for (const { text, marked } of markWords(lines.join('\n'), whole)) {
    text.split('\n').forEach((part, index) => {
      if (index) result.push([])
      if (part) result.at(-1)!.push({ text: part, marked })
    })
  }
  return result
}
