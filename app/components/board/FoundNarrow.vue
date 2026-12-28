<script setup lang="ts">
const { columns, turn } = useBoard()
const { write } = useLetterButtons()
const { front } = useFrontCard('found', () => columns.value.found.map(job => job.ref))
const job = computed(() => columns.value.found.find(({ ref }) => ref === front.value))
</script>

<template>
  <template v-if="job">
    <SheetSmall look="ad" label="The job ad" :more="columns.found.length > 1">
      <p class="mb-3 text-[38px]/[1.12] font-bold">{{ job.title }}</p>
      <p class="mb-6">{{ [job.employer, job.city].filter(Boolean).join(', ') }}</p>
      <BoardAd :job-ref="job.ref" />
    </SheetSmall>
    <BoardSmallTitle :title="job.short_title" :note="jobNote(job)" class="mt-3.5" />
    <!-- Only green if nothing else is more important. -->
    <UButton size="lg" class="mt-3 w-full" v-bind="turn === 'found' ? {} : { color: 'neutral', variant: 'outline' }" loading-auto @click="write(job.ref)">Write letter</UButton>
  </template>
</template>
