import createClient from 'openapi-fetch'
import type { paths } from '~/types/api'

/** Asks the API through our own server. TypeScript knows each route and its answer. */
export const api = createClient<paths>({ baseUrl: '/api' })
