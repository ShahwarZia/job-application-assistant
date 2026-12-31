import type { Page } from '@playwright/test'
import type { Decision, FoundJob, Letter, LetterState, NewSearch, UsedSearch } from '../app/types'

/** Fictional answers of the API, for what the demo can't show or is too slow for. */

export const job = (ref: string, parts: Partial<FoundJob> = {}): FoundJob => ({
  ref,
  title: `Job ${ref} (m/w/d)`,
  short_title: `Job ${ref}`,
  employer: 'Muster GmbH',
  city: 'Berlin',
  skill_hits: ['Vue 3', 'TypeScript'],
  prescore: '2 of 9',
  languages: [],
  link: `https://www.arbeitsagentur.de/jobsuche/jobdetail/${ref}`,
  is_new: false,
  is_hidden: false,
  ...parts,
})

export const letter = (runId: string, state: LetterState, parts: Partial<Letter> = {}): Letter => {
  const { ref, title, short_title, employer, link } = job(runId)
  return {
    run_id: runId,
    job: { ref, title, short_title, employer, link },
    version: 1,
    state,
    changed_at: '2026-12-01T10:00:00Z',
    etag: 'x',
    changed: [],
    sender: { name: 'Erika Mustermann', address: 'Musterweg 12, 10115 Berlin' },
    recipient: ['Muster GmbH', 'Beispielstraße 8', '10179 Berlin'],
    subject: [`Bewerbung als ${short_title}`],
    has_address_from_ad: true,
    text: '',
    paragraphs: [{ text: 'Sehr geehrte Damen und Herren,', facts: [], problems: [] }],
    facts: {},
    gaps: [],
    problems: [],
    left_out: [],
    pages: 1,
    ...parts,
  }
}

export const writing = (): LetterState => ({ kind: 'writing', since: new Date().toISOString(), step: null })

/** What the check would say: only 2014 is wrong. */
const checked = (text: string) => ({ text, facts: [], problems: text.includes('2014') ? [{ words: '2014', reason: '"2014" is in none of your facts', typed: true }] : [] })

/** The letter after an `edit`. A paragraph that is still the same keeps its facts. */
export function edited(old: Letter, { recipient, subject, text }: Partial<Decision>): Letter {
  const version = old.version + 1
  return {
    ...old, version, etag: `v${version}`, changed_at: new Date(Date.parse(old.changed_at) + 1000).toISOString(),
    recipient: recipient ?? old.recipient, subject: subject ?? old.subject,
    left_out: old.left_out.filter(sentence => !text?.includes(sentence)),
    paragraphs: text ? text.split('\n\n').map(one => old.paragraphs.find(paragraph => paragraph.text === one) ?? checked(one)) : old.paragraphs,
  }
}

/**
 * Answers all questions about letters. Change `letters` during a test, as the API would do it.
 * `asked` holds the paths, so a test sees what the page has asked for. With `refusal`, no
 * letter starts, is sent back or approved, and it is the reason. `decisions` holds what the page has sent, also if it was
 * refused, because another window was faster. `problemsNow` are the paragraphs with their new marks after one approval that stops.
 */
export async function answerLetters(page: Page, letters: Letter[]) {
  const server = { letters, isDown: false, refusal: '', problemsNow: undefined as Letter['paragraphs'] | undefined, asked: [] as string[], decisions: [] as Decision[] }
  /** A started letter is written, or it waits for the others. */
  const start = (runId: string) => {
    const before = server.letters.filter(one => ['writing', 'queued'].includes(one.state.kind)).length
    const started = letter(runId, before ? { kind: 'queued', before } : writing())
    server.letters = [started, ...server.letters.filter(one => one.run_id !== runId)]
    return started
  }
  await page.route('**/api/letters{,/**}', (route) => {
    const path = new URL(route.request().url()).pathname.slice('/api'.length)
    server.asked.push(path)
    if (server.isDown) return route.abort()
    if (route.request().method() === 'POST') {
      if (path.endsWith('/decision')) {
        const decision = route.request().postDataJSON()
        const old = server.letters.find(one => path === `/letters/${one.run_id}/decision`)!
        server.decisions.push(decision)
        if (decision.etag !== old.etag) return route.fulfill({ status: 409, json: { detail: 'the letter has changed since you have seen it' } })
        // As after a corrected fact: the text is the same, so the etag too, but there is a new problem.
        if (decision.action === 'approve' && server.problemsNow) {
          const { problemsNow } = server
          server.problemsNow = undefined
          server.letters = server.letters.map(one => one === old ? { ...old, paragraphs: problemsNow } : one)
          return route.fulfill({ status: 409, json: { detail: 'version 1 was not exported, because your facts have changed, and the check found a new problem. Read it, then approve it again' } })
        }
        if (decision.action !== 'edit' && server.refusal) return route.fulfill({ status: 409, json: { detail: server.refusal } })
        const now = decision.action === 'edit' ? edited(old, decision) : { ...old, state: decision.action === 'approve' ? { kind: 'exported' as const } : writing() }
        server.letters = server.letters.map(one => one === old ? now : one)
        return route.fulfill({ json: now })
      }
      if (server.refusal) return route.fulfill({ status: 409, json: { detail: server.refusal } })
      return route.fulfill({ status: 202, json: start(path === '/letters' ? route.request().postDataJSON().ref : path.split('/')[2]!) })
    }
    if (route.request().method() === 'DELETE') {
      server.letters = server.letters.filter(one => path !== `/letters/${one.run_id}`)
      return route.fulfill({ status: 204 })
    }
    if (path === '/letters') return route.fulfill({ json: server.letters })
    if (path.endsWith('/pages/1')) return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 595 842"/>' })
    const found = server.letters.find(one => path === `/letters/${one.run_id}`)
    return found ? route.fulfill({ json: found }) : route.fulfill({ status: 404, json: { detail: 'there is no such letter' } })
  })
  return server
}

/**
 * Answers all questions about jobs. `searches` counts how often the page has searched, and `sent`
 * holds what it has sent. A search finds the jobs in `jobs`, whatever its words are. There is no
 * profile, so the skills stay in the order of the API. `answerData()` after it gives one.
 */
export async function answerJobs(page: Page, jobs: FoundJob[], searchedAt: string | null = new Date().toISOString()) {
  const profile: UsedSearch = { search_terms: ['Frontend Entwickler'], where: 'Berlin', radius_km: 25, is_own: false }
  const server = { jobs, searchedAt, search: searchedAt ? profile : null, more: 0, searches: 0, sent: [] as NewSearch[], isDown: false, adText: 'Der Titel\nWir arbeiten mit Vue 3.', sentence: '' }
  const list = () => ({ searched_at: server.searchedAt, search: server.search, counts: { searches: 1, failed_searches: 0, found: 1, read: 1, failed: 0, gone: 0, not_read: 0, more_on_board: server.more }, jobs: server.searchedAt ? server.jobs : [] })
  await page.route('**/api/profile', route => route.fulfill({ status: 409, json: { detail: 'there is no profile yet' } }))
  await page.route('**/api/jobs{,/*}', (route) => {
    const path = new URL(route.request().url()).pathname.slice('/api/jobs'.length)
    if (path === '/search') {
      server.searches++
      const sent: NewSearch = route.request().postDataJSON()
      server.sent.push(sent)
      if (server.isDown) return route.fulfill({ status: 502, json: { detail: 'the job board gave no usable answer' } })
      server.searchedAt = new Date().toISOString()
      server.search = sent.search_terms ? { search_terms: sent.search_terms, where: sent.where!, radius_km: sent.radius_km!, is_own: true } : profile
    }
    if (path === '/hidden') {
      if (server.isDown) return route.abort()
      const { ref, hidden } = route.request().postDataJSON()
      server.jobs = server.jobs.map(one => one.ref === ref ? { ...one, is_hidden: hidden } : one)
    }
    if (['', '/search', '/hidden'].includes(path)) return route.fulfill({ json: list() })
    const found = server.jobs.find(one => path === `/${one.ref}`)
    return route.fulfill({ json: { ...found, languages: found?.languages.map(language => ({ ...language, sentence: server.sentence })), external_url: null, ad_text: server.adText, truncated: false } })
  })
  return server
}
