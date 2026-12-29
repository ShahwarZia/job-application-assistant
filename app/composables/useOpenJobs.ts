import { useEventListener } from '@vueuse/core'

/** Loads the jobs for a page that shows them, and keeps them up to date while it is open. */
export function useOpenJobs() {
  const { setup } = useSetup()
  const { openJobs } = useFoundJobs()

  // The page is ready before the API.
  watch(setup, (ready) => { if (ready) openJobs() }, { immediate: true })
  // Another tab can have changed the list, or it has got old while this tab was open.
  useEventListener(document, 'visibilitychange', () => { if (setup.value && document.visibilityState === 'visible') openJobs() })
}
