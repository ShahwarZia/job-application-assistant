import type { components } from '~/types/api'

export type Setup = components['schemas']['Setup']

const PAUSE = 1000 // between two questions
const LONG_WAIT = 60_000 // the first start of all loads the API, which can take a minute

let asking: Promise<void> | undefined // once for the whole app, not for each component

/** What the API knows about your files. `setup` is null as long as the API is starting. */
export function useSetup() {
  const setup = useState<Setup | null>('setup', () => null)
  const slow = useState('setup-slow', () => false)

  /** Something is missing or broken, so Home shows the first start page. */
  const incomplete = computed(() => {
    if (!setup.value) return false
    const { profile, me, model } = setup.value
    return [profile, me, model].some(part => part !== 'ok')
  })

  async function ask() {
    const timer = setTimeout(() => { slow.value = true }, LONG_WAIT)
    // No limit: the page can't do anything without the API, and the terminal shows its errors.
    while (!setup.value) {
      // Until the API is ready, our server answers with an error, which gives no `data`.
      const { data } = await api.GET('/setup', { signal: AbortSignal.timeout(5000) })
      if (data) setup.value = data
      else await new Promise(resolve => setTimeout(resolve, PAUSE))
    }
    clearTimeout(timer)
  }

  /** After a page has saved something. Without an answer, the old one stays. */
  async function askAgain() {
    const { data } = await api.GET('/setup')
    if (data) setup.value = data
  }

  asking ??= ask()
  return { setup, slow, incomplete, askAgain }
}
