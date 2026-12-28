import { expect, test } from 'vitest'
import { api, problemOf } from '../../app/utils/api'

test('the reason from the API becomes a sentence', () => {
  expect(problemOf({ detail: 'the job board gave no usable answer' })).toBe('The job board gave no usable answer.')
  expect(problemOf({ detail: 'Is it still running?' })).toBe('Is it still running?')
})

test('an error without a reason sends you to the terminal', () => {
  for (const error of [undefined, {}, { detail: '' }, { detail: [{ msg: 'Field required' }] }]) {
    expect(problemOf(error)).toBe('Something went wrong. The terminal says why.')
  }
})

test('if nothing answers, it is a normal answer with an error', async () => {
  // The client keeps the fetch() from its start, so the request itself has to fail.
  const { data, error, response } = await api.GET('/letters', { fetch: () => Promise.reject(new TypeError('Failed to fetch')), baseUrl: 'http://test.example' })
  expect(data).toBeUndefined()
  expect(response.status).toBe(503)
  expect(problemOf(error)).toBe('The app gives no answer. Is it still running in the terminal?')
})
