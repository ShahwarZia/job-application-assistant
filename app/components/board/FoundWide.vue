<script setup lang="ts">
const { columns } = useBoard()
const { drop } = useJobButtons()
const { choose } = useFrontCard('found', () => columns.value.found.map(job => job.ref))
const cards = computed(() => columns.value.found.map(job => ({ id: job.ref, title: job.short_title, job })))
</script>

<template>
  <BoardCardStack step="found" :cards="cards">
    <template #front="{ card }">
      <!-- After "Undo", the job is in front again, where you have seen it last. -->
      <JobsCard :job="card.job" :drop="() => drop(card.job, () => choose(card.id))" />
    </template>
  </BoardCardStack>
</template>
