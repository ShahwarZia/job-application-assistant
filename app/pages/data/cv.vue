<script setup lang="ts">
import { useEventListener } from '@vueuse/core'

/** A new CV: choose the file, check what the AI may see, and choose what to take from its answer. */
definePageMeta({ hasNoBar: true })
const { setup, incomplete } = useSetup()
const { pieces, draft, choices, unchanged, lists, knownCity, typedCity, whyNot, waiting, problem, loadSaved, read, send, save, drop } = useCv()
const { saved, isChanged } = useMyData()
const tellSaved = useSavedMessage()

// Without a contact, the API can't hide your name. And it compares each CV with the saved profile
// first, so with a broken one it would refuse the CV after all your work. So the page says both before.

const step = computed(() => draft.value ? 'choose' : pieces.value ? 'text' : 'file')
const TITLES = { file: 'Your CV', text: 'What the AI may see', choose: 'What the AI has found' }
const title = useTemplateRef('title')
// What you have pressed is gone. So the keyboard and a screen reader go on at the title.
watch(step, async () => {
  await nextTick()
  title.value?.focus({ preventScroll: true })
  window.scrollTo(0, 0)
})

const over = ref(false) // a file is above the field
function take(files?: FileList | null) {
  over.value = false
  if (files?.[0]) read(files[0])
}

/** Without the reset, the same file a second time would be no change, also if you have corrected it. */
function pick(input: HTMLInputElement) {
  take(input.files)
  input.value = ''
}

// You can have changed your data since your last look at this page, and the limits count for all of it.
if (draft.value) loadSaved()
const leftOut = computed(() => [...draft.value?.left_out ?? [], ...draft.value?.career?.left_out ?? []])

async function saveIt() {
  const isFirst = setup.value?.profile === 'missing' // then Home shows the next step, or your first jobs
  const before = saved.value
  if (!await save() || !saved.value) return
  tellSaved(before, saved.value)
  await navigateTo(isFirst || incomplete.value ? '/' : '/data')
}

// A file that you drop beside the field: the browser would open it, and your text would be lost.
useEventListener(document, ['dragover', 'drop'], event => event.preventDefault())
</script>

<template>
  <StartingPage v-if="!setup" />
  <PageBody v-else-if="setup.contact !== 'ok'">
    <PageTitle>First your name</PageTitle>
    <p class="mt-6.5 mb-6 max-w-140 text-lg">The app hides your name and address in your CV before the AI gets it. So it has to know them.</p>
    <UButton to="/data/contact">Name and address</UButton>
  </PageBody>
  <PageBody v-else-if="setup.profile === 'broken' && step === 'file'">
    <PageTitle>Your profile is broken</PageTitle>
    <p class="mt-6.5 mb-6 max-w-140 text-lg">The app compares a new CV with it, so it has to work first. The terminal says where the file is and what is wrong. Correct or delete it, and reload this page.</p>
    <UButton to="/" color="neutral" variant="outline">Home</UButton>
  </PageBody>
  <div v-else class="flex flex-1 flex-col bg-found desk:grid desk:h-dvh desk:flex-none desk:grid-cols-[minmax(0,1fr)_clamp(22rem,32%,30rem)] desk:grid-rows-[auto_minmax(0,1fr)_auto]">
    <header class="px-4 pt-1.5 desk:px-5.5 desk:pt-4.5 desk:pb-6">
      <NuxtLink to="/data" class="mb-3.5 flex min-h-11 w-fit items-center gap-1.5 text-soft hover:text-primary"><PencilChevron back />My data</NuxtLink>
      <h1 ref="title" tabindex="-1" class="font-display text-[44px]/[0.94] font-extrabold tracking-[-0.01em] outline-none desk:text-[56px]/[0.92]">{{ TITLES[step] }}</h1>
    </header>
    <!-- On a phone it stands above the text, or you would read it too late. -->
    <aside class="px-4 pt-3.5 pb-5 text-[17px] desk:col-start-2 desk:row-span-2 desk:row-start-1 desk:scroll-column desk:bg-writing desk:px-6.5 desk:pt-24 desk:text-lg">
      <p v-if="step === 'file'">The file stays on this PC, and the app doesn't keep it. Next, you see its text and decide what the AI gets.</p>
      <template v-else-if="step === 'text'">
        <p><span class="rounded-xs bg-ink px-1.5 py-[2px] text-paper">Black</span> stays on this PC. The AI gets the rest.</p>
        <p class="mt-2.5 desk:mt-4"><strong>Something private is still white?</strong> Mark it with the <span class="max-desk:hidden">mouse</span><span class="desk:hidden">finger</span> and hide it.</p>
        <p class="mt-2.5 desk:mt-4"><strong>Too much is black?</strong> Click it, and the AI gets it.</p>
        <p class="mt-2.5 text-soft desk:mt-4">Names of employers can stay. The app needs them.</p>
      </template>
      <template v-else>
        <p v-if="choices.length">Take away what is wrong. Only what has a tick comes into your data.</p>
        <p v-if="!draft?.career" class="mt-2.5 desk:mt-4">The part for the interview is missing, because the AI gave no good answer. You can save now and read your CV again later.</p>
      </template>
      <button v-if="step !== 'file'" type="button" class="min-h-11 cursor-pointer text-soft underline underline-offset-4 hover:text-primary desk:mt-5" :disabled="Boolean(waiting)" @click="drop">Take another file</button>
    </aside>
    <!-- The key: a new step begins at its top. -->
    <section :key="step" class="flex-1 px-4 pb-8 desk:col-start-1 desk:row-span-2 desk:row-start-2 desk:scroll-column desk:px-5.5">
      <label
        v-if="step === 'file'" class="grid min-h-80 cursor-pointer place-items-center px-6 py-12 text-center has-focus-visible:outline-2 has-focus-visible:outline-primary"
        :class="over ? 'bg-paper-typing' : 'bg-paper'" @dragover.prevent="over = true" @dragleave="over = false" @drop.prevent="take($event.dataTransfer?.files)"
      >
        <input type="file" accept=".pdf,.docx,.md,.txt" class="sr-only" :disabled="waiting === 'file'" @change="pick($event.target as HTMLInputElement)">
        <span class="flex flex-col items-center gap-5">
          <svg viewBox="0 0 72 92" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="w-14 text-primary"><path d="M35 88C36 62 37 34 36 6M10 33C20 26 29 15 36 5c6 11 14 20 25 27" /></svg>
          <span class="font-display text-[30px]/none font-extrabold">{{ waiting === 'file' ? 'Reading your CV ...' : 'Choose your CV' }}</span>
          <span class="text-soft"><span class="max-desk:hidden">Or drop it here. </span>PDF, Word, Markdown or text</span>
        </span>
      </label>
      <DataCvText v-else-if="step === 'text' && pieces" v-model="pieces" :locked="waiting === 'ai'" :class="waiting === 'ai' && 'opacity-55'" />
      <template v-else>
        <p v-if="!choices.length" class="mb-9 text-lg">There is nothing new in this CV. Your data stays as it is.</p>
        <DataChoose :choices="choices" :unchanged="unchanged" :terms="lists.search_terms.length" />
        <UFormField v-if="choices.length && !knownCity" label="In which city do you search?" class="mt-9 max-w-100"><UInput v-model="typedCity" maxlength="60" class="w-full" /></UFormField>
        <details v-if="leftOut.length" class="mt-9 text-soft">
          <summary class="w-fit cursor-pointer">{{ leftOut.length === 1 ? '1 entry' : `${leftOut.length} entries` }} of the AI left out</summary>
          <ul class="mt-2.5 flex flex-col gap-1.5"><li v-for="(entry, i) in leftOut" :key="i">{{ leftOutText(entry) }}</li></ul>
        </details>
      </template>
    </section>
    <div v-if="step !== 'file' || problem" class="sticky bottom-0 z-10 bg-writing px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] desk:static desk:col-start-2 desk:row-start-3 desk:px-6.5 desk:py-4.25">
      <p v-if="problem || (choices.length && whyNot)" role="alert" class="mb-3 font-bold">{{ problem || whyNot }}</p>
      <p v-if="step === 'choose' && choices.length && isChanged" class="mb-3">You have changes on My data that are not saved. If you save here, they are gone.</p>
      <UButton v-if="step === 'text'" block :loading="waiting === 'ai'" @click="send">{{ waiting === 'ai' ? 'The AI reads it ...' : 'Send this text to the AI' }}</UButton>
      <UButton v-else-if="step === 'choose' && !choices.length" block to="/data" @click="drop">Back to my data</UButton>
      <UButton v-else-if="step === 'choose'" block :disabled="Boolean(whyNot)" :loading="waiting === 'save'" @click="saveIt">Save</UButton>
    </div>
  </div>
</template>
