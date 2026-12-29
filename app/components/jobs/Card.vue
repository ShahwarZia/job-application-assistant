<script setup lang="ts">
import type { FoundJob, LetterSummary } from '~/types'

/** One job: how well it fits, the next step for it, and the ad itself. Home and Jobs both show it. */
const { job, letter = undefined, bringBack = undefined } = defineProps<{ job: FoundJob, letter?: LetterSummary, drop: () => unknown, bringBack?: () => unknown }>()
const { write, tryAgain } = useLetterButtons()
</script>

<template>
  <BoardFrontCard :title="job.short_title">
    <template #note>
      {{ placeText(job) }}
      <p>{{ [skillText(job), gapText(job)].filter(Boolean).join(', ') }}</p>
      <p v-if="letter && whyItStopped(letter.state)">{{ whyInDetail(letter.state) }}</p>
      <p><AdLink :link="job.link">{{ letter?.state.kind === 'exported' ? 'Apply' : 'Open' }} on arbeitsagentur.de</AdLink></p>
      <SkillBadges :skills="job.skill_hits" class="mt-2.5" />
    </template>
    <template #actions>
      <UButton v-if="job.is_hidden" class="flex-1" color="neutral" variant="outline" loading-auto @click="bringBack">Put it back on the list</UButton>
      <template v-else-if="!letter">
        <UButton class="flex-1" loading-auto @click="write(job.ref)">Write letter</UButton>
        <UButton color="neutral" variant="outline" loading-auto @click="drop">Not for me</UButton>
      </template>
      <BoardClock v-else-if="isBusy(letter.state)" :state="letter.state" />
      <UButton v-else-if="letter.state.kind === 'review'" class="flex-1" :to="`/letters/${letter.run_id}`">Review letter</UButton>
      <UButton v-else-if="letter.state.kind === 'exported'" class="flex-1" color="neutral" variant="outline" :to="`/letters/${letter.run_id}`">Open letter</UButton>
      <UButton v-else class="flex-1" loading-auto @click="tryAgain(letter.run_id)">Try again</UButton>
    </template>
    <BoardAd :job-ref="job.ref" class="text-[15px]" />
  </BoardFrontCard>
</template>
