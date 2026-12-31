<script setup lang="ts">
/**
 * The review: your letter with its facts on the left, the finished page and the ad on the right.
 * On a phone these are three tabs, and "Approve" stands where the menu is on the other pages.
 */
definePageMeta({ hasNoBar: true })
const runId = useRoute().params.id as string
const { setup } = useSetup()
const back = useWayBack()
const { letter, state, fields, isGone, failed, load, saving, deciding, lastStep, type, enter, leave, undo, sendBack, approve, putBack, remove } = useReview(runId)
const { columns } = useBoard()
const { tryAgain } = useLetterButtons()

const busy = computed(() => Boolean(state.value && isBusy(state.value)))
const locked = computed(() => Boolean(state.value && isLocked(state.value)))
const others = computed(() => columns.value.you.filter(other => other.run_id !== runId))

const isDesk = useIsDesk()
const tab = ref<'text' | 'page' | 'ad'>('text')
/** On a desktop the text is always there, so only the other two take turns. */
const view = computed({ get: () => tab.value === 'ad' ? 'ad' : 'page', set: (now) => { tab.value = now } })
const views = computed(() => [{ key: 'page' as const, label: state.value?.kind === 'exported' ? 'Approved' : 'Finished page' }, { key: 'ad' as const, label: 'Job ad' }])
const page = useTemplateRef('page')
const approving = ref(false)
async function approveIt() {
  approving.value = true
  const unseen = await approve()
  approving.value = false
  await nextTick()
  // The button was locked and has lost the focus. So the next Enter goes on where you were.
  if (document.activeElement === document.body) page.value?.querySelector<HTMLElement>('[data-approve] :is(a, button)')?.focus({ preventScroll: true })
  if (state.value?.kind === 'exported') {
    tab.value = 'page' // with your signature
    window.scrollTo(0, 0)
  }
  if (unseen === undefined) return
  // The problems about the whole letter stand above the finished page.
  if (problemsOf(letter.value!)[unseen]?.paragraph === undefined) tab.value = 'page'
  else if (!isDesk.value) tab.value = 'text'
  await nextTick()
  page.value?.querySelectorAll('[data-problem]')[unseen]?.scrollIntoView({ block: 'center' })
}
async function removeIt() { if (await remove()) await navigateTo(back.to) }
</script>

<template>
  <StartingPage v-if="!setup" />
  <PageBody v-else-if="isGone">
    <PageTitle>This letter is gone</PageTitle>
    <UButton :to="back.to" class="mt-8">{{ back.label }}</UButton>
  </PageBody>
  <div
    v-else-if="letter && state" ref="page"
    class="flex flex-1 flex-col bg-you desk:grid desk:h-dvh desk:flex-none desk:grid-cols-[minmax(0,1fr)_clamp(25rem,calc((100dvh-12rem)*0.707+3.25rem),33.5vw)] desk:grid-rows-[auto_minmax(0,1fr)_auto_7rem]"
  >
    <!-- On a desktop the page fills the window, and the two sides scroll on their own. The right
         one is as wide as the window is high, so that you see the whole finished page. The last row
         has a fixed height: a long comment grows into the row above it, only on the left. -->
    <header class="px-5 pt-1.5 pb-4.5 desk:px-5.5 desk:pt-4.5 desk:pb-4">
      <div class="mb-3.5 flex min-h-11 items-center justify-between gap-4 text-soft">
        <NuxtLink :to="back.to" class="flex min-h-11 items-center gap-1.5 hover:text-primary"><PencilChevron back />{{ back.label }}</NuxtLink>
        <!-- On the left of "Undo", so that the button stays where it is: a click on it leaves the
             field first, and that starts a save. -->
        <span role="status" class="ml-auto max-desk:sr-only">{{ saving ? 'Checking ...' : '' }}</span>
        <button v-if="lastStep && !locked" type="button" class="min-h-11 cursor-pointer font-bold text-ink underline underline-offset-4 hover:text-primary" @click="undo">
          <template v-if="lastStep.isSentBack"><span aria-hidden="true" class="desk:hidden">Undo</span><span class="max-desk:sr-only">Back to the letter before</span></template>
          <template v-else>Undo<span class="max-desk:sr-only"> my last change</span></template>
        </button>
        <NuxtLink v-if="others[0]" :to="`/letters/${others[0].run_id}`" class="flex min-h-11 items-center gap-1.5 whitespace-nowrap hover:text-primary">{{ others.length }} more {{ others.length === 1 ? 'needs' : 'need' }} you<PencilChevron /></NuxtLink>
      </div>
      <h1 lang="de" class="job-title font-display text-[44px]/[0.94] font-extrabold tracking-[-0.01em] text-balance desk:text-[56px]/[0.92]">{{ toCard(letter).title }}</h1>
      <p class="mt-1.5 text-soft">{{ letter.job?.employer }}<template v-if="state.kind === 'review'">, {{ countProblems(letter) }}</template><template v-else-if="state.kind === 'exported'">, approved on {{ dayOf(letter.changed_at) }}</template></p>
      <p v-if="state.kind === 'exported' && letter.job" class="text-soft"><AdLink :link="letter.job.link">Apply on arbeitsagentur.de</AdLink></p>
    </header>
    <ReviewTabs v-model="tab" :tabs="[{ key: 'text', label: 'Text' }, ...views]" class="desk:hidden" />
    <div class="flex-1 px-4 pb-4 desk:col-start-1 desk:scroll-column desk:pr-0 desk:pl-5.5" :class="tab !== 'text' && 'max-desk:hidden'">
      <ReviewLetter
        :letter="letter" :fields="fields" :locked="locked || deciding || !letter.paragraphs.length" :asks="!locked" :class="busy && 'opacity-55'"
        @type="type" @enter="enter" @leave="leave" @put-back="putBack"
      />
      <ReviewDelete @remove="removeIt" />
    </div>
    <ReviewRightSide
      v-model="view" :views="views" :shown="isDesk || tab !== 'text'" :letter="letter" :locked="locked" :busy="busy"
      class="flex-1 px-4 py-5 desk:col-start-2 desk:row-span-3 desk:row-start-1 desk:scroll-column desk:bg-approved desk:px-6.5 desk:pt-8.5"
      :class="[tab === 'text' && 'max-desk:hidden', tab === 'ad' ? 'bg-found' : 'bg-approved']"
    />
    <div class="bg-writing px-4 py-3.5 desk:col-start-1 desk:row-span-2 desk:row-start-3 desk:px-5.5 desk:py-4.25">
      <BoardClock v-if="busy" :state="state" />
      <ReviewSendBack v-else-if="state.kind === 'review'" :send="sendBack" />
      <div v-else class="flex min-h-13.5 items-center justify-between gap-4">
        <template v-if="state.kind !== 'exported'">
          <p>{{ whyItStopped(state) }}</p>
          <UButton color="neutral" variant="outline" loading-auto @click="tryAgain(runId)">Try again</UButton>
        </template>
        <template v-else-if="others[0]">
          <p class="min-w-0 truncate">Next: <strong lang="de">{{ toCard(others[0]).title }}</strong></p>
          <UButton color="neutral" variant="outline" class="flex-none" :to="`/letters/${others[0].run_id}`">Next letter</UButton>
        </template>
        <template v-else><p>No other letter needs you.</p><UButton color="neutral" variant="outline" :to="back.to">{{ back.label }}</UButton></template>
      </div>
    </div>
    <div data-approve class="sticky bottom-0 z-10 flex items-start gap-2.5 bg-approved px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] desk:static desk:col-start-2 desk:row-start-4 desk:px-6.5 desk:py-4.25">
      <template v-if="state.kind === 'exported'">
        <UButton class="flex-1" :to="`/api/letters/${runId}/file`" target="_blank" external>Open PDF</UButton>
        <UButton color="neutral" variant="outline" :to="`/api/letters/${runId}/file`" download external>Download</UButton>
      </template>
      <UButton v-else class="flex-1" :disabled="busy || !letter.paragraphs.length" :loading="approving" @click="approveIt">{{ problemsOf(letter).length ? 'Approve it anyway' : 'Approve and save as PDF' }}</UButton>
    </div>
  </div>
  <PageBody v-else-if="failed">
    <p>The letter could not be loaded. <button type="button" class="cursor-pointer font-bold text-primary underline" @click="load">Try again</button></p>
    <UButton :to="back.to" color="neutral" variant="outline" class="mt-8">{{ back.label }}</UButton>
  </PageBody>
</template>
