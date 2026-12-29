<script setup lang="ts">
import { useNow } from '@vueuse/core'

/**
 * The last search as one line. "Change" opens its fields in the same place. Nothing is searched
 * before you click "Search", because each search sends many requests to the job board.
 */
const { list, running, searching, problem, search, searchAgain } = useFoundJobs()
const isDesk = useIsDesk()
const last = computed(() => list.value?.search)

/** While it searches, the line already shows your new words. Those of your profile only the API knows. */
const title = computed(() => {
  if (running.value?.search_terms) return searchText({ search_terms: running.value.search_terms, where: running.value.where ?? '', radius_km: running.value.radius_km ?? 0 })
  if (last.value && !(running.value && last.value.is_own)) return searchText(last.value)
  return running.value ? 'The search of your profile' : 'No search yet'
})

const now = useNow({ interval: 60_000 })
/** If a search has failed, the jobs of the one before are still there. */
const note = computed(() => {
  const when = list.value?.searched_at && whenText(list.value.searched_at, now.value)
  if (!problem.value) return when ? `Searched ${when}.` : ''
  return when && list.value?.jobs.length ? `${problem.value} These jobs are from ${when}.` : problem.value
})

const isOpen = ref(false)
const words = ref<string[]>([])
const place = ref('')
const radius = ref(25)
const missing = ref('')
const line = useTemplateRef('line')
const wordsField = useTemplateRef('wordsField')
const placeField = useTemplateRef('placeField')

function change() {
  if (last.value) {
    words.value = [...last.value.search_terms]
    place.value = last.value.where
    radius.value = last.value.radius_km
  }
  missing.value = ''
  isOpen.value = true
}

/** The focus goes to the line, because the button that you have pressed is gone. */
async function close() {
  isOpen.value = false
  await nextTick()
  line.value?.focus({ preventScroll: true })
}

async function submit() {
  // The word that you are still typing comes into the list only when you leave the field.
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  await nextTick()
  const wrong = whatIsMissing(words.value, place.value)
  missing.value = wrong?.text ?? ''
  if (wrong) return (wrong.field === 'words' ? wordsField : placeField).value?.inputRef?.focus()
  await close()
  await search({ search_terms: [...words.value], where: place.value.trim(), radius_km: radius.value })
  if (problem.value) isOpen.value = true // your words are still in the fields
}

async function takeProfile() {
  await close()
  await search()
}
</script>

<template>
  <form v-if="isOpen" aria-label="Search" class="flex flex-col gap-4" @submit.prevent="submit" @keydown.esc="close">
    <!-- UFormField and not a plain label: that one belongs to the first button in it, so a click on it would delete the first word. -->
    <UFormField :label="`Words or job titles, up to ${MAX_WORDS}`">
      <UInputTags ref="wordsField" v-model="words" :max="MAX_WORDS" :max-length="80" :autofocus="isDesk" add-on-blur add-on-paste :placeholder="words.length < MAX_WORDS ? 'Add one' : ''" class="w-full" />
    </UFormField>
    <div class="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-3">
      <UFormField label="Place"><UInput ref="placeField" v-model="place" maxlength="60" class="w-full" /></UFormField>
      <UFormField label="How far away"><USelect v-model="radius" :items="radiusSteps(radius)" class="w-full" /></UFormField>
    </div>
    <p v-if="missing || problem" role="alert" class="font-bold">{{ missing || problem }}</p>
    <!-- mousedown: otherwise it leaves the field first, and your last word comes into the list. That can
         need another line, so the button would move away before you release the mouse. -->
    <div class="flex flex-wrap items-center gap-2.5" @mousedown.prevent>
      <UButton type="submit" :loading="searching">Search</UButton>
      <UButton color="neutral" variant="outline" @click="close">Cancel</UButton>
      <button v-if="last?.is_own" type="button" class="min-h-11 cursor-pointer underline underline-offset-4 hover:text-primary max-sm:w-full max-sm:text-left sm:ml-auto" @click="takeProfile">Search with my profile</button>
    </div>
  </form>
  <div v-else class="flex flex-col gap-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-5">
    <div class="min-w-0">
      <p ref="line" lang="de" tabindex="-1" class="job-title font-display text-[28px]/[1.08] font-extrabold text-balance outline-none desk:text-[30px]/[1.08]">{{ title }}</p>
      <p v-if="!searching" class="mt-2 text-soft">
        <span role="status">{{ note }}</span>
        {{ ' ' }}<button type="button" class="cursor-pointer underline underline-offset-4 hover:text-primary" @click="searchAgain">Search again</button>
      </p>
    </div>
    <UButton color="neutral" variant="outline" size="lg" class="flex-none self-start" :disabled="searching" @click="change">Change</UButton>
  </div>
</template>
