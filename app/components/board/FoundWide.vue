<script setup lang="ts">
const { columns } = useBoard()
const cards = computed(() => columns.value.found.map(job => ({ id: job.ref, title: job.short_title, job })))
</script>

<template>
  <BoardCardStack step="found" :cards="cards">
    <template #front="{ card }">
      <BoardFrontCard :title="card.title">
        <template #note>
          {{ jobNote(card.job) }}
          <SkillBadges :skills="card.job.skill_hits" class="mt-2.5" />
        </template>
        <BoardAd :job-ref="card.id" class="text-[15px]" />
      </BoardFrontCard>
    </template>
  </BoardCardStack>
</template>
