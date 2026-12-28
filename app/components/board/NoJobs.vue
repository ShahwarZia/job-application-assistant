<script setup lang="ts">
/** Why "Found" is empty. */
defineProps<{ small?: boolean }>()
const { searching, problem, openJobs } = useFoundJobs()
const { loaded } = useBoard()
</script>

<template>
  <!-- One element for all three, so that a screen reader hears when the text changes. -->
  <BoardHint :small="small" role="status">
    <template v-if="searching">The app searches for jobs that fit your profile. This takes a few seconds.</template>
    <template v-else-if="problem">{{ problem }}</template>
    <template v-else-if="loaded">No more jobs here. The app searches again tomorrow.</template>
    <template v-if="problem && !searching" #action><UButton color="neutral" variant="outline" @click="openJobs">Try again</UButton></template>
  </BoardHint>
</template>
