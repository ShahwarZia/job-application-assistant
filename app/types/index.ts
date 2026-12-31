import type { components } from './api'

/** Short names for what the API answers. `api.d.ts` is generated, so they can't stand there. */
type Schema = components['schemas']
export type FoundJob = Schema['ListedJob']
export type JobList = Schema['JobList']
export type JobAd = Schema['JobAd']
export type NewSearch = Schema['NewSearch']
export type UsedSearch = Schema['UsedSearch']
export type Letter = Schema['LetterDetails']
export type LetterParagraph = Schema['LetterParagraph']
export type Fact = Schema['NamedFact']
/** What you decide about a letter. `useLetters()` adds which one you have seen. */
export type Decision = Partial<Schema['SeenDecision']> & Pick<Schema['SeenDecision'], 'action'>
export type LetterSummary = Schema['LetterSummary']
export type LetterState = LetterSummary['state']
export type Contact = Schema['Contact']
export type CvPiece = Schema['Piece']
export type DraftProfile = Schema['DraftProfile']
export type Profile = Schema['Profile']
export type Career = Schema['Career']
export type Station = Schema['Station']
export type Place = Schema['Place']
export type NewFact = Schema['NewFact']
export type SavedFact = Schema['SavedFact']
export type Interview = Schema['Interview']
export type Topic = Schema['Topic']
export type Sentence = Schema['Sentence']
