<script setup lang="ts">
/** The review: your letter with its facts on the left, the finished page and the ad on the right. */
const runId = useRoute().params.id as string
const { setup } = useSetup()
const { letter, state, fields, isGone, failed, load, saving, undoing, canUndo, type, enter, leave, undo } = useReview(runId)
const { columns } = useBoard()

const busy = computed(() => Boolean(state.value && isBusy(state.value)))
const locked = computed(() => Boolean(state.value && isLocked(state.value)))
const others = computed(() => columns.value.you.filter(other => other.run_id !== runId))
</script>

<template>
  <StartingPage v-if="!setup" />
  <PageBody v-else-if="isGone">
    <PageTitle>This letter is gone</PageTitle>
    <UButton to="/" class="mt-8">Home</UButton>
  </PageBody>
  <div
    v-else-if="letter && state"
    class="flex flex-1 flex-col bg-you desk:grid desk:h-dvh desk:flex-none desk:grid-cols-[minmax(0,1fr)_clamp(25rem,calc((100dvh-12rem)*0.707+3.25rem),33.5vw)] desk:grid-rows-[auto_minmax(0,1fr)_auto]"
  >
    <!-- On a desktop the page fills the window, and the two sides scroll on their own. The right
         one is as wide as the window is high, so that you see the whole finished page. -->
    <header class="px-5 pt-1.5 pb-4.5 desk:px-5.5 desk:pt-4.5 desk:pb-4">
      <div class="mb-3.5 flex min-h-11 items-center justify-between gap-4 text-soft">
        <NuxtLink to="/" class="flex min-h-11 items-center gap-1.5 hover:text-primary"><PencilChevron back />Home</NuxtLink>
        <!-- On the left of "Undo", so that the button stays where it is: a click on it leaves the
             field first, and that starts a save. -->
        <span role="status" class="ml-auto max-desk:sr-only">{{ saving ? 'Checking ...' : '' }}</span>
        <button v-if="canUndo && !locked" type="button" class="min-h-11 cursor-pointer font-bold text-ink underline underline-offset-4 hover:text-primary" @click="undo">Undo<span class="max-desk:sr-only"> my last change</span></button>
        <NuxtLink v-if="others[0]" :to="`/letters/${others[0].run_id}`" class="flex min-h-11 items-center gap-1.5 whitespace-nowrap hover:text-primary">{{ others.length }} more {{ others.length === 1 ? 'needs' : 'need' }} you<PencilChevron /></NuxtLink>
      </div>
      <h1 lang="de" class="job-title font-display text-[44px]/[0.94] font-extrabold tracking-[-0.01em] text-balance desk:text-[56px]/[0.92]">{{ toCard(letter).title }}</h1>
      <p class="mt-1.5 text-soft">{{ letter.job?.employer }}<template v-if="state.kind === 'review'">, {{ countProblems(letter) }}</template></p>
    </header>
    <ReviewLetter
      :letter="letter" :fields="fields"
      :locked="locked || undoing || !letter.paragraphs.length" :asks-for-address="letter.has_address_from_ad && !locked"
      class="px-4 pb-8 desk:col-start-1 desk:overflow-y-auto desk:pr-0 desk:pl-5.5" :class="busy && 'opacity-55'"
      @type="type" @enter="enter" @leave="leave"
    />
    <div v-if="state.kind !== 'review' && state.kind !== 'exported'" class="bg-writing px-4 py-3.5 desk:col-start-1 desk:px-5.5 desk:py-4.25">
      <BoardClock v-if="busy" :state="state" />
      <p v-else class="flex min-h-13.5 items-center">{{ whyItStopped(state) }}</p>
    </div>
    <!-- On a phone, the bar covers the bottom. -->
    <ReviewRightSide :letter="letter" :locked="locked" :busy="busy" class="flex-1 bg-approved px-4 pt-6 pb-24 desk:col-start-2 desk:row-span-3 desk:row-start-1 desk:overflow-y-auto desk:px-6.5 desk:pt-8.5 desk:pb-5" />
  </div>
  <PageBody v-else-if="failed">
    <p>The letter could not be loaded. <button type="button" class="cursor-pointer font-bold text-primary underline" @click="load">Try again</button></p>
  </PageBody>
</template>
