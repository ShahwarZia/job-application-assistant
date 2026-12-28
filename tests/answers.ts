import type { Page } from '@playwright/test'
import type { FoundJob, Letter, LetterState } from '../app/types'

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

/**
 * Answers all questions about letters. Change `letters` during a test, as the API would do it.
 * `asked` holds the paths, so a test sees what the page has asked for. With `refusal`, no
 * letter starts, and it is the reason.
 */
export async function answerLetters(page: Page, letters: Letter[]) {
  const server = { letters, isDown: false, refusal: '', asked: [] as string[] }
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
      if (server.refusal) return route.fulfill({ status: 409, json: { detail: server.refusal } })
      return route.fulfill({ status: 202, json: start(path === '/letters' ? route.request().postDataJSON().ref : path.split('/')[2]!) })
    }
    if (path === '/letters') return route.fulfill({ json: server.letters })
    if (path.endsWith('/pages/1')) return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 595 842"/>' })
    const found = server.letters.find(one => path === `/letters/${one.run_id}`)
    return found ? route.fulfill({ json: found }) : route.fulfill({ status: 404, json: { detail: 'there is no such letter' } })
  })
  return server
}

/** Answers all questions about jobs. `searches` counts how often the page has searched. */
export async function answerJobs(page: Page, jobs: FoundJob[], searchedAt: string | null = new Date().toISOString()) {
  const server = { jobs, searchedAt, searches: 0, isDown: false, adText: 'Der Titel\nWir arbeiten mit Vue 3.' }
  const list = () => ({ searched_at: server.searchedAt, search: null, counts: null, jobs: server.searchedAt ? server.jobs : [] })
  await page.route('**/api/jobs{,/*}', (route) => {
    const path = new URL(route.request().url()).pathname.slice('/api/jobs'.length)
    if (path === '/search') {
      server.searches++
      if (server.isDown) return route.fulfill({ status: 502, json: { detail: 'the job board gave no usable answer' } })
      server.searchedAt = new Date().toISOString()
    }
    if (path === '/hidden') {
      if (server.isDown) return route.abort()
      const { ref, hidden } = route.request().postDataJSON()
      server.jobs = server.jobs.map(one => one.ref === ref ? { ...one, is_hidden: hidden } : one)
    }
    if (['', '/search', '/hidden'].includes(path)) return route.fulfill({ json: list() })
    const found = server.jobs.find(one => path === `/${one.ref}`)
    return route.fulfill({ json: { ...found, external_url: null, ad_text: server.adText, truncated: false } })
  })
  return server
}
