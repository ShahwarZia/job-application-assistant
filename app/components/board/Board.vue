<script setup lang="ts">
/** Home, as soon as your files are complete: the four columns, and which one is open. */
const { searching, problem } = useFoundJobs()
const { loaded, columns } = useBoard()
const isDesk = useIsDesk()

useOpenJobs()

// Without jobs, the column itself says what is wrong.
const toast = useToast()
watch(problem, (text) => {
  if (text && columns.value.found.length) toast.add({ title: 'The search for new jobs did not work', description: text })
})

// If you come back from a letter, the column from before is open again, unless it is empty now.
const kept = useState<StepKey | undefined>('open-column')
const chosen = ref(isBackFromLetter() && kept.value && columns.value[kept.value].length ? kept.value : undefined)
watch(chosen, (now) => { kept.value = now })
const first = computed<StepKey>(() => {
  const order = ['you', 'found', 'writing', 'approved'] as const
  // During a search, "Found" is only empty for a moment.
  return order.find(step => columns.value[step].length || (step === 'found' && searching.value)) ?? 'found'
})
const open = computed({ get: () => chosen.value ?? first.value, set: (step) => { chosen.value = step } })
// From here on only a click changes it. Otherwise a letter that gets ready would take the
// job away that you are reading.
watch(loaded, (isLoaded) => { if (isLoaded) chosen.value ??= first.value }, { immediate: true })
</script>

<template>
  <div class="flex flex-1 flex-col">
    <h1 class="sr-only">Home</h1>
    <BoardColumns v-if="isDesk" v-model="open" />
    <BoardTabs v-else v-model="open" />
  </div>
</template>
