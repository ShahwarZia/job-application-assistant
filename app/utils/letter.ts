import type { Letter, LetterState, LetterSummary } from '~/types'
import { problemsOf } from './review'

const many = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`

/** What the board needs to know about a letter to show it as a card. */
export const toCard = (letter: LetterSummary) => ({
  id: letter.run_id,
  title: letter.job?.short_title ?? 'Unknown job',
  employer: letter.job?.employer ?? '',
  letter,
})
export type LetterCard = ReturnType<typeof toCard>

/**
 * What happens with a letter now, short for a narrow column. Only real steps of the API and
 * no progress bar, or a model that hangs would look busy.
 */
export function stepText(state: LetterState): { long: string, short: string } {
  if (state.kind === 'queued') {
    const text = `Waits for ${many(state.before, 'letter')} before it`
    return { long: `${text}.`, short: text }
  }
  const step = state.kind === 'writing' ? state.step : undefined
  switch (step?.kind) {
    case 'corrects': {
      const found = many(step.problems.length, 'problem')
      return { long: `The check found ${found}.\nThe model is correcting ${step.problems.length === 1 ? 'it' : 'them'}.`, short: `Found ${found}, correcting ${step.problems.length === 1 ? 'it' : 'them'}` }
    }
    case 'no_answer':
      if (step.next_model) return { long: `${step.model} gave no answer.\nNow ${step.next_model} is asked.`, short: 'No answer, asking another model' }
      return { long: `${step.model} gave no answer.`, short: 'The model gave no answer' }
    case 'asks_once_more':
      return { long: 'All models are busy.\nThe app asks them again in a moment.', short: 'All models are busy, asking again' }
    case 'not_corrected':
      return { long: 'The model could not correct it.\nYou get it with its problems.', short: 'Could not be corrected' }
    default: // at the start, and if a model is asked in another form
      return { long: 'The model is writing it.', short: 'The model is writing it' }
  }
}

/** Why a letter needs you although it isn't ready. '' if it is. */
export function whyItStopped(state: LetterState): string {
  if (state.kind === 'stopped') return 'The app was closed while it was written'
  if (state.kind !== 'failed') return ''
  return {
    draft: 'No model gave an answer',
    fix: 'The model could not correct it',
    check: 'The check did not run',
    export: 'The PDF could not be made',
  }[state.failed_step]
}

/** The same with the reason from the API, for the card that has the room. */
export function whyInDetail(state: LetterState): string {
  const reason = state.kind === 'failed' && state.reason
  return reason ? `${whyItStopped(state)}: ${reason}` : whyItStopped(state)
}

export function countProblems(letter: Letter): string {
  const count = problemsOf(letter).length
  return count ? `${many(count, 'problem')} found` : 'no problems found'
}

/** The letters whose job or company has all the words that you search for, in any order. */
export function findLetters(letters: LetterSummary[], wanted: string): LetterSummary[] {
  const words = wanted.toLowerCase().split(/\s+/).filter(Boolean)
  return letters.filter((letter) => {
    const { title, employer } = toCard(letter)
    const text = `${title} ${letter.job?.title ?? ''} ${employer}`.toLowerCase()
    return words.every(word => text.includes(word))
  })
}

/** For example "27 December", and with the year if it isn't this one. */
export function dayOf(time: string, now = new Date()): string {
  const day = new Date(time)
  return day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: day.getFullYear() === now.getFullYear() ? undefined : 'numeric' })
}

/** The time since the start, for example "1:50". */
export function clock(since: string, now: number): string {
  const seconds = Math.max(0, Math.floor((now - Date.parse(since)) / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
