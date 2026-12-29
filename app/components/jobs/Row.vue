<script setup lang="ts">
import type { FoundJob, LetterSummary } from '~/types'

/** One job of the list. A click anywhere on it opens the ad. */
const { job, letter = undefined, open } = defineProps<{ job: FoundJob, letter?: LetterSummary, open: boolean }>()
const step = computed(() => letter && stepOf(letter))
</script>

<template>
  <!-- The open row has the shade of the right side, so you see that the two belong together. -->
  <li
    :data-job="job.ref" class="relative border-t border-ink/20 px-5 py-3.5 last:border-b sm:grid sm:grid-cols-[minmax(0,1fr)_10.5rem] sm:gap-x-6 desk:px-5.5"
    :class="open && 'bg-writing'"
  >
    <div class="min-w-0">
      <!-- The link lies over the whole row. aria-current: the router takes all rows for this page, because only the query is different. -->
      <NuxtLink
        :to="{ query: { job: job.ref } }" :replace="open" :aria-current="open ? 'true' : undefined" lang="de"
        class="job-title text-lg/tight font-bold after:absolute after:inset-0 hover:text-primary desk:text-[19px]/tight"
      >{{ job.short_title }}</NuxtLink>
      <span v-if="job.is_new" class="ml-2 text-[15px] font-bold text-primary">New</span>
      <p class="mt-0.5 wrap-anywhere text-soft">{{ placeText(job) }}</p>
    </div>
    <div class="sm:pt-0.5">
      <p v-if="step" class="flex items-center gap-1.5 font-bold" :class="step === 'you' && 'text-primary'">
        <PencilTick v-if="step === 'approved'" class="w-5.5" />
        <PencilQuestion v-else-if="step === 'you'" class="w-3" />
        {{ labelOf(step) }}
      </p>
      <p v-if="gapText(job)" class="text-soft">{{ gapText(job) }}</p>
    </div>
    <SkillBadges v-if="job.skill_hits.length" :skills="job.skill_hits" short class="mt-2 sm:col-span-2" />
    <p v-else class="mt-1 text-soft sm:col-span-2">{{ skillText(job) }}</p>
  </li>
</template>
