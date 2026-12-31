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
 * the next job would take its place just when you want to see the clock. It also has to be there
 * again when you come back from its letter.
 */
const route = useRoute()
const router = useRouter()
const last = useState('open-ad', () => '')
if (!isBackFromLetter()) last.value = ''
const next = ref('') // the one that opens when the open one leaves the list
const open = computed(() => {
  const find = (ref: unknown) => jobs.value.find(job => job.ref === ref)
  const chosen = find(route.query.job)
  // Without the letters, a job that has one already would look like a new job.
  if (chosen || !isDesk.value || !loaded.value) return chosen
  return find(last.value) ?? find(next.value) ?? jobs.value.find(job => !letterOf(job)) ?? jobs.value[0]
})
// By its number, because each answer of the API brings a new object for the same job.
// immediate: if the jobs are loaded already, the first ad is open from the start.
watch(() => open.value?.ref, (now) => { if (now) last.value = now }, { immediate: true })
watch(() => open.value?.ref, (now, before) => {
  const follower = next.value
  if (!isDesk.value && !now !== !before) switchSides(now, follower)
})

/**
 * On a phone, the ad takes the place of the list. While the list is hidden, the browser forgets
 * how far you have scrolled, so the page remembers it. Also after a look at another page.
 */
const page = useTemplateRef('page')
const place = useState('jobs-place', () => 0)
async function switchSides(now: string | undefined, follower: string) {
  if (now) place.value = window.scrollY
  await nextTick()
  window.scrollTo(0, now ? 0 : place.value)
  // What had the focus is hidden now. So the keyboard goes on in the ad, or at its row in the list.
  const rowOf = (ref: string) => [...page.value?.querySelectorAll<HTMLElement>('[data-job]') ?? []].find(({ dataset }) => dataset.job === ref)
  const target = now ? page.value?.querySelector<HTMLElement>('article') : (rowOf(last.value) ?? rowOf(follower))?.querySelector('a')
  target?.focus({ preventScroll: true })
}

/** Back in the history if you have come from the list. Otherwise the Back button would open the ad again. */
async function toList() {
  const back = router.options.history.state.back
  const before = typeof back === 'string' ? router.resolve(back) : undefined
  if (before?.path === route.path && !before.query.job) router.back()
  else await router.replace({ query: {} })
}

/** The answer of the API can take a moment, and you can be on another page by then. */
const isHere = () => router.currentRoute.value.path === '/jobs'

/** "Not for me" or the way back: the job leaves this list, and the next one opens. A phone shows the list again. */
async function leave(job: FoundJob, change: (job: FoundJob) => Promise<boolean>) {
  const at = jobs.value.findIndex(({ ref }) => ref === job.ref)
  // Before the change, or for a moment the best job would open and ask the job board for its ad.
  next.value = (jobs.value[at + 1] ?? jobs.value[at - 1] ?? job).ref
  const hasWorked = await change(job)
  if (hasWorked && isHere() && isDesk.value) {
    await router.replace({ query: { job: next.value } })
    // The button that you have pressed is gone. So the keyboard goes on in the new card.
    if (document.activeElement === document.body) page.value?.querySelector('article')?.focus({ preventScroll: true })
  }
  else if (hasWorked && isHere()) await toList()
  next.value = ''
}
/** After "Undo", a desktop opens the job again. On a phone it is only back in the list. */
function showAgain(job: FoundJob) {
  if (isDesk.value && isHere()) router.replace({ query: { job: job.ref } })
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
  <div v-else ref="page" class="flex flex-1 flex-col bg-found max-desk:mt-3.5 desk:grid desk:h-dvh desk:flex-none desk:grid-cols-[minmax(0,1fr)_clamp(27.5rem,43%,44rem)]">
    <!-- On a desktop the page fills the window, and the two sides scroll on their own. -->
    <section v-show="isDesk || !open" aria-label="All jobs" class="flex-1 pb-24 desk:scroll-column desk:pb-6">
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
    <section v-if="open" :key="open.ref" aria-label="Job ad" class="flex flex-1 flex-col bg-writing px-4 pt-3 pb-19.5 desk:scroll-column desk:px-5.5 desk:pt-11 desk:pb-0">
      <button type="button" class="mb-1.5 flex min-h-11 cursor-pointer items-center gap-1.5 self-start text-soft hover:text-primary desk:hidden" @click="toList"><PencilChevron back />All jobs</button>
      <JobsCard :job="open" :letter="letterOf(open)" :drop="() => leave(open!, job => drop(job, () => showAgain(job)))" :bring-back="() => leave(open!, bringBack)" />
    </section>
  </div>
</template>
