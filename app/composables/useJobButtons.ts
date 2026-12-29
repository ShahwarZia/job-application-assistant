import type { FoundJob } from '~/types'

/**
 * "Not for me" and the way back. Both answer whether it has worked. If not, a message says why
 * and the job stays where it was.
 */
export function useJobButtons() {
  const { hideJob } = useFoundJobs()
  const toast = useToast()

  /**
   * Without a question before it, because nothing is lost: "Undo" brings the job back.
   * `afterUndo` is for a page that wants to show the job again then.
   */
  async function drop(job: FoundJob, afterUndo?: () => void) {
    const problem = await hideJob(job.ref, true)
    if (problem) toast.add({ title: 'The job is still on your list', description: problem })
    else toast.add({
      title: `${job.short_title} is off your list`,
      duration: 8000,
      orientation: 'horizontal',
      actions: [{ label: 'Undo', size: 'lg', variant: 'link', class: 'text-pencil-200 hover:text-paper active:text-paper', onClick: async () => { if (await bringBack(job)) afterUndo?.() } }],
    })
    return !problem
  }

  async function bringBack(job: FoundJob) {
    const problem = await hideJob(job.ref, false)
    if (problem) toast.add({ title: 'The job is still off your list', description: problem })
    return !problem
  }

  return { drop, bringBack }
}
