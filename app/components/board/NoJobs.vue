<script setup lang="ts">
/** Why "Found" is empty. */
defineProps<{ small?: boolean }>()
const { searching, problem, openJobs } = useFoundJobs()
const { loaded } = useBoard()
const { withGap, hidesGaps } = useJobList()
const { letters } = useLetters()
/** Without this, you could not see why there are no jobs, because the switch is on the page Jobs. */
const hidden = computed(() => hidesGaps.value ? toColumns(withGap.value, letters.value ?? []).found : [])
</script>

<template>
  <!-- One element for all three, so that a screen reader hears when the text changes. -->
  <BoardHint :small="small" role="status">
    <template v-if="searching">The app searches for jobs. This takes a few seconds.</template>
    <template v-else-if="problem">{{ problem }}</template>
    <template v-else-if="loaded && hidden.length">No more jobs here. On the page Jobs, you hide {{ askText(hidden) }}.</template>
    <template v-else-if="loaded">No more jobs here. With other words you find more.</template>
    <template v-if="problem && !searching" #action><UButton color="neutral" variant="outline" @click="openJobs">Try again</UButton></template>
    <template v-else-if="loaded && !searching" #action><UButton color="neutral" variant="outline" :size="small ? 'lg' : 'xl'" to="/jobs">Change the search</UButton></template>
  </BoardHint>
</template>
