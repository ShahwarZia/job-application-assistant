<script setup lang="ts">
import type { FoundJob } from '~/types'

const { columns } = useBoard()
const { write } = useLetterButtons()
const { hideJob } = useFoundJobs()
const { choose } = useFrontCard('found', () => columns.value.found.map(job => job.ref))
const toast = useToast()

// Without a question before it, because nothing is lost: "Undo" brings the job back.
async function drop(job: FoundJob) {
  const problem = await hideJob(job.ref, true)
  if (problem) toast.add({ title: 'The job is still on your board', description: problem })
  else toast.add({
    title: `${job.short_title} is off your board`,
    duration: 8000,
    orientation: 'horizontal',
    actions: [{ label: 'Undo', size: 'lg', variant: 'link', class: 'text-pencil-200 hover:text-paper active:text-paper', onClick: () => bringBack(job) }],
  })
}

async function bringBack(job: FoundJob) {
  const problem = await hideJob(job.ref, false)
  if (problem) toast.add({ title: 'The job is still off your board', description: problem })
  else choose(job.ref) // in front again, where you have seen it last
}

const cards = computed(() => columns.value.found.map(job => ({ id: job.ref, title: job.short_title, job })))
</script>

<template>
  <BoardCardStack step="found" :cards="cards">
    <template #front="{ card }">
      <BoardFrontCard :title="card.title">
        <template #note>
          {{ jobNote(card.job) }}
          <p><AdLink :link="card.job.link">Open on arbeitsagentur.de</AdLink></p>
          <SkillBadges :skills="card.job.skill_hits" class="mt-2.5" />
        </template>
        <template #actions>
          <UButton class="flex-1" loading-auto @click="write(card.id)">Write letter</UButton>
          <UButton color="neutral" variant="outline" loading-auto @click="drop(card.job)">Not for me</UButton>
        </template>
        <BoardAd :job-ref="card.id" class="text-[15px]" />
      </BoardFrontCard>
    </template>
  </BoardCardStack>
</template>
