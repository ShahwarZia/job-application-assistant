import type { Profile } from '~/types'

/** Says that your profile is saved, and offers a new search if the found jobs don't fit to it any more. */
export function useSavedMessage() {
  const { list, ads, loadJobs, searchAgain } = useFoundJobs()
  const toast = useToast()

  return async function tellSaved(before: Profile | null, now: Profile) {
    ads.value = {} // an open ad marks your skills and languages, so it has to load again
    if (!list.value) await loadJobs() // you can have opened My data first
    const why = whySearchAgain(before, now, list.value?.search)
    if (!why) return toast.add({ title: 'Saved' })
    toast.add({
      title: 'Saved',
      description: why,
      duration: 10_000,
      actions: [{
        label: 'Search again', size: 'lg', variant: 'link', class: 'px-0 text-pencil-200 hover:text-paper active:text-paper',
        // The page Jobs shows that it searches, and what it finds.
        onClick: () => {
          searchAgain()
          navigateTo('/jobs')
        },
      }],
    })
  }
}
