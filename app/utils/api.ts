import createClient from 'openapi-fetch'
import type { paths } from '~/types/api'

/** Asks the API through our own server. TypeScript knows each route and its answer. */
export const api = createClient<paths>({ baseUrl: '/api' })

// fetch() throws if nothing answers, for example after Ctrl+C in the terminal, and then all
// code after it stops. As a normal answer with an error, it is a problem like any other.
api.use({
  onError: () => Response.json({ detail: 'the app gives no answer. Is it still running in the terminal?' }, { status: 503 }),
})

/** Why a request failed, as a sentence for the page. */
export function problemOf(error: unknown): string {
  // A 422 has a list here, and an error of our own server has nothing.
  const detail = (error as { detail?: unknown } | undefined)?.detail
  if (typeof detail !== 'string' || !detail) return 'Something went wrong. The terminal says why.'
  return `${detail.charAt(0).toUpperCase()}${detail.slice(1)}${/[.?!]$/.test(detail) ? '' : '.'}`
}
