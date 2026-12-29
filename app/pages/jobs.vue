<script setup lang="ts">
import type { FoundJob } from '~/types'

/** All jobs of the last search: the list on the left, and the ad of one of them on the right. */
const { setup } = useSetup()
const { list, searching, problem } = useFoundJobs()
const { all, fresh, dropped, withGap, hidesGaps } = useJobList()
const { letters } = useLetters()
const { loaded } = useBoard()
const { drop, bringBack } = useJobButtons()
const isDesk = useIsDesk()
useOpenJobs()

const wanted = ref<'all' | 'new' | 'dropped'>('all')
const tabs = computed(() => [
  { key: 'all' as const, label: `${all.value.length} ${all.value.length === 1 ? 'job' : 'jobs'}`, jobs: all.value },
  { key: 'new' as const, label: `${fresh.value.length} new`, jobs: fresh.value },
  { key: 'dropped' as const, label: `${dropped.value.length} not for me`, jobs: dropped.value },
].filter(tab => tab.key === 'all' || tab.jobs.length))
/** If the tab that you have chosen gets empty, it closes, and you see all jobs. */
const tab = computed(() => tabs.value.find(({ key }) => key === wanted.value) ?? tabs.value[0]!)
const jobs = computed(() => tab.value.jobs)
// For good. Otherwise it would open by itself as soon as it has a job again.
watch(() => tab.value.key, (key) => { wanted.value = key })

/** The newest one, if there are several. The API gives them in this order. */
const letterOf = (job: FoundJob) => letters.value?.find(letter => letter.job?.ref === job.ref)

/**
 * The job whose ad is open. Your choice stands in the URL. Without one, a desktop still shows an
 * ad: the best job without a letter. This one has to stay when you start its letter. Otherwise
 * the next job would take its place just when you want to see the clock.
 */
const route = useRoute()
const router = useRouter()
const last = ref('')
const next = ref('') // the one that opens when the open one leaves the list
const open = computed(() => {
  const find = (ref: unknown) => jobs.value.find(job => job.ref === ref)
  const chosen = find(route.query.job)
  // Without the letters, a job that has one already would look like a new job.
  if (chosen || !isDesk.value || !loaded.value) return chosen
  return find(last.value) ?? find(next.value) ?? jobs.value.find(job => !letterOf(job)) ?? jobs.value[0]
})
// By its number, because each answer of the API brings a new object for the same job.
watch(() => open.value?.ref, (ref) => {
  if (ref) last.value = ref
  if (!isDesk.value) window.scrollTo(0, 0) // the ad takes the place of the list
})

/** "Not for me" or the way back: the job leaves this list, and the next one opens. */
const adSide = useTemplateRef('adSide')
async function leave(job: FoundJob, change: (job: FoundJob) => Promise<boolean>) {
  const at = jobs.value.findIndex(({ ref }) => ref === job.ref)
  // Before the change, or for a moment the best job would open and ask the job board for its ad.
  next.value = (jobs.value[at + 1] ?? jobs.value[at - 1] ?? job).ref
  if (await change(job) && isDesk.value) {
    await router.replace({ query: { job: next.value } })
    // The button that you have pressed is gone. So the keyboard goes on in the new card.
    if (document.activeElement === document.body) adSide.value?.querySelector('article')?.focus({ preventScroll: true })
  }
  next.value = ''
}
/** After "Undo", the job is open again. But you can be on another page by then. */
function showAgain(job: FoundJob) {
  if (isDesk.value && router.currentRoute.value.path === '/jobs') router.replace({ query: { job: job.ref } })
}

/** Why the list is empty. If a search has failed, the line above says it. */
const nothing = computed(() => {
  if (searching.value || problem.value || !loaded.value) return ''
  if (hidesGaps.value && withGap.value.length) return `You hide ${askText(withGap.value)}.`
  if (list.value?.jobs.length) return 'All jobs of this search are off your list.'
  return setup.value?.demo ? 'No jobs found. The demo only has six, all in Berlin.' : 'No jobs found. Check the place, or take other words and a wider area.'
})
const more = computed(() => tab.value.key === 'all' ? list.value?.counts?.more_on_board : 0)
</script>

<template>
  <StartingPage v-if="!setup" />
  <div v-else class="flex flex-1 flex-col bg-found max-desk:mt-3.5 desk:grid desk:h-dvh desk:flex-none desk:grid-cols-[minmax(0,1fr)_clamp(27.5rem,43%,44rem)]">
    <!-- On a desktop the page fills the window, and the two sides scroll on their own. -->
    <section v-show="isDesk || !open" aria-label="All jobs" class="flex-1 pb-24 desk:overflow-y-auto desk:pb-6">
      <header class="px-5 pt-4.5 desk:px-5.5 desk:pt-11">
        <PageTitle class="-ml-0.5">Jobs</PageTitle>
        <JobsSearch v-if="list || problem" class="mt-7.5" />
        <!-- It is there all the time, so that a screen reader hears when a search starts. -->
        <p role="status" class="flex items-center gap-3 font-display text-[30px]/none font-extrabold desk:text-[36px]/none" :class="searching && 'mt-7 mb-5 pb-2'">
          <template v-if="searching"><UIcon name="i-lucide-loader-circle" class="size-[0.9em] flex-none animate-spin text-primary" />Searching the job board</template>
        </p>
        <div v-if="loaded && !searching" class="mt-7 mb-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-2.5">
          <div role="group" aria-label="Which jobs" class="flex flex-wrap gap-x-5 gap-y-2.5 pb-1 font-display text-[30px]/none font-extrabold desk:gap-x-6 desk:text-[36px]/none">
            <button
              v-for="{ key, label } in tabs" :key="key" type="button" :aria-pressed="tab.key === key"
              class="relative cursor-pointer pb-2 whitespace-nowrap hover:text-primary" :class="tab.key !== key && 'text-closed'" @click="wanted = key"
            >
              {{ label }}
              <PencilUnderline v-if="tab.key === key && tabs.length > 1" class="absolute -bottom-1.5 -left-1 h-3 w-16.5" />
            </button>
          </div>
          <USwitch v-if="withGap.length && tab.key !== 'dropped'" v-model="hidesGaps" :label="`Hide ${askText(withGap)}`" class="min-h-11 items-center" />
        </div>
      </header>
      <template v-if="loaded && jobs.length">
        <ul aria-label="Jobs" :class="searching && 'opacity-55'"><JobsRow v-for="job in jobs" :key="job.ref" :job="job" :letter="letterOf(job)" :open="job === open" /></ul>
        <p v-if="more" class="px-5 pt-6 text-soft desk:px-5.5">The job board has up to {{ more }} more jobs for these words. The app reads about 100 in one search, so you find the others with more exact words.</p>
      </template>
      <BoardHint v-else-if="nothing" class="px-5 desk:px-5.5">{{ nothing }}</BoardHint>
    </section>
    <!-- key: another ad starts at its top, and with its first ten skills. -->
    <section v-if="open" :key="open.ref" ref="adSide" aria-label="Job ad" class="flex flex-1 flex-col bg-writing px-4 pt-3 pb-19.5 desk:overflow-y-auto desk:px-5.5 desk:pt-11 desk:pb-0">
      <NuxtLink to="/jobs" class="mb-1.5 flex min-h-11 items-center gap-1.5 self-start text-soft hover:text-primary desk:hidden"><PencilChevron back />All jobs</NuxtLink>
      <JobsCard :job="open" :letter="letterOf(open)" :drop="() => leave(open!, job => drop(job, () => showAgain(job)))" :bring-back="() => leave(open!, bringBack)" />
    </section>
  </div>
</template>
