<script setup lang="ts">
import type { LetterSummary } from '~/types'

/** One letter: its title opens it, and the button does the next step. */
const { letter } = defineProps<{ letter: LetterSummary }>()
const { tryAgain } = useLetterButtons()
const card = computed(() => toCard(letter))
const kind = computed(() => letter.state.kind)
const note = computed(() => kind.value === 'exported' ? dayOf(letter.changed_at) : whyItStopped(letter.state))
</script>

<template>
  <li class="flex min-h-18.5 items-center gap-4 border-t border-ink/20 py-3 desk:gap-6 desk:first:border-t-0 desk:first:pt-0">
    <div class="min-w-0 flex-1 desk:grid desk:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] desk:items-start desk:gap-6">
      <div class="min-w-0">
        <NuxtLink :to="`/letters/${card.id}`" lang="de" class="job-title text-lg/tight font-bold hover:text-primary desk:text-[19px]/tight">{{ card.title }}</NuxtLink>
        <p class="wrap-anywhere text-soft">{{ card.employer }}</p>
      </div>
      <BoardClock v-if="isBusy(letter.state)" :state="letter.state" look="row" class="max-desk:mt-1 desk:-mt-1.5" />
      <p v-else-if="note" class="text-soft desk:mt-0.5">{{ note }}</p>
    </div>
    <!-- The title is for a screen reader, which would only say "Review" again and again. -->
    <UButton v-if="kind === 'review'" size="lg" :aria-label="`Review: ${card.title}`" :to="`/letters/${card.id}`" class="flex-none desk:w-32">Review</UButton>
    <UButton v-else-if="kind === 'exported'" size="lg" :aria-label="`Open PDF: ${card.title}`" color="neutral" variant="outline" :to="`/api/letters/${card.id}/file`" target="_blank" external class="flex-none desk:w-32">Open PDF</UButton>
    <UButton v-else-if="!isBusy(letter.state)" size="lg" :aria-label="`Try again: ${card.title}`" color="neutral" variant="outline" loading-auto class="flex-none desk:w-32" @click="tryAgain(card.id)">Try again</UButton>
    <span v-else class="w-32 flex-none max-desk:hidden" />
  </li>
</template>
