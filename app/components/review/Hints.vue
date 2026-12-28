<script setup lang="ts">
import type { Letter } from '~/types'

/** What you should know about the whole letter before you read it. */
defineProps<{ letter: Letter, asksForAddress: boolean }>()
</script>

<template>
  <div class="grid content-start gap-3.5">
    <ReviewNote v-if="asksForAddress" mark="question">Is the company there too? The ad only gives the place of work.</ReviewNote>
    <ReviewNote v-if="letter.gaps.length">
      <p class="font-bold">Not in the letter: {{ letter.gaps.join(', ') }}</p>
      <p class="text-soft">The ad asks for it, but none of your facts shows it.</p>
    </ReviewNote>
  </div>
</template>
