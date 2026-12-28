<script setup lang="ts">
/** What the column shows that you work in. */
const { step } = defineProps<{ step: StepKey }>()
const { columns } = useBoard()
</script>

<template>
  <BoardFoundWide v-if="step === 'found' && columns.found.length" />
  <BoardNoJobs v-else-if="step === 'found'" />
  <BoardHint v-else>{{ hintOf(step) }}</BoardHint>
</template>
