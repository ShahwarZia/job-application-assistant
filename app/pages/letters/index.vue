<script setup lang="ts">
/** All letters, in the same steps and shades as on Home, but from top to bottom. */
const { setup } = useSetup()
const { letters } = useLetters()
const { columns } = useBoard()

const MANY = 8 // with fewer letters, you find one without a search field
const wanted = ref('')
/** Also with fewer, if you are searching: without the field, you could not see why letters are missing. */
const hasSearch = computed(() => (letters.value?.length ?? 0) >= MANY || Boolean(wanted.value))
const bands = computed(() => (['writing', 'you', 'approved'] as const)
  .map(key => ({ step: STEPS.find(step => step.key === key)!, letters: findLetters(columns.value[key], wanted.value) }))
  .filter(band => band.letters.length))
</script>

<template>
  <StartingPage v-if="!setup" />
  <div v-else class="flex flex-1 flex-col">
    <header class="flex flex-col gap-4 px-5 pt-4.5 pb-6 desk:bg-found desk:flex-row desk:items-end desk:justify-between desk:px-5.5 desk:pt-11 desk:pb-8">
      <PageTitle class="-ml-0.5">Letters</PageTitle>
      <input
        v-if="hasSearch" v-model="wanted" type="search" aria-label="Find a company or a job" placeholder="Find a company or a job"
        class="min-h-13.5 w-full rounded-lg bg-paper px-4.5 text-base placeholder:text-closed focus-visible:outline-2 focus-visible:outline-primary desk:w-84"
      >
    </header>
    <LettersBand v-for="band in bands" :key="band.step.key" :step="band.step" :count="band.letters.length">
      <LettersRow v-for="letter in band.letters" :key="letter.run_id" :letter="letter" />
    </LettersBand>
    <div v-if="letters && !bands.length" class="flex-1 bg-found px-5 pt-8.5 desk:px-5.5">
      <BoardHint v-if="wanted" role="status">No letter fits "{{ wanted }}".</BoardHint>
      <BoardHint v-else>
        There is no letter yet. Pick a job, and the app writes one.
        <template #action><UButton to="/">See the jobs</UButton></template>
      </BoardHint>
    </div>
  </div>
</template>
