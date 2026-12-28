<script setup lang="ts">
/** What the column shows that you work in. */
const { step } = defineProps<{ step: StepKey }>()
const { columns } = useBoard()
</script>

<template>
  <BoardFoundWide v-if="step === 'found' && columns.found.length" />
  <BoardNoJobs v-else-if="step === 'found'" />
  <BoardWritingWide v-else-if="step === 'writing' && columns.writing.length" />
  <BoardYouWide v-else-if="step === 'you' && columns.you.length" />
  <BoardApprovedWide v-else-if="step === 'approved' && columns.approved.length" />
  <BoardHint v-else>{{ hintOf(step) }}</BoardHint>
</template>
