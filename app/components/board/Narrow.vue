<script setup lang="ts">
/** What the other columns show: the card in front as a small page. */
const { step } = defineProps<{ step: StepKey }>()
const { columns } = useBoard()
</script>

<template>
  <BoardFoundNarrow v-if="step === 'found' && columns.found.length" />
  <BoardNoJobs v-else-if="step === 'found'" small />
  <BoardWritingNarrow v-else-if="step === 'writing' && columns.writing.length" />
  <BoardYouNarrow v-else-if="step === 'you' && columns.you.length" />
  <BoardApprovedNarrow v-else-if="step === 'approved' && columns.approved.length" />
  <BoardHint v-else small>{{ hintOf(step) }}</BoardHint>
</template>
