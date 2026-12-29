<script setup lang="ts">
import type { Letter } from '~/types'

/** What you should know about the whole letter before you read it. */
defineProps<{ letter: Letter, asks: boolean }>()
defineEmits<{ putBack: [sentence: string] }>()
</script>

<template>
  <div class="grid content-start gap-3.5">
    <!-- On a desktop they stand above the finished page, and on a phone that is another tab. -->
    <ReviewNote v-for="problem in letter.problems" :key="problem" mark="wave" class="desk:hidden"><p class="font-bold first-letter:uppercase">{{ problem }}</p></ReviewNote>
    <ReviewNote v-if="asks && letter.has_address_from_ad" mark="question">Is the company there too? The ad only gives the place of work.</ReviewNote>
    <ReviewNote v-if="asks && letter.left_out.length">
      <p class="font-bold">Not in the letter any more:</p>
      <div v-for="sentence in letter.left_out" :key="sentence" class="not-last:mb-1.5">
        <p lang="de">{{ sentence }}</p>
        <button type="button" class="min-h-11 cursor-pointer font-bold underline underline-offset-4 hover:text-primary desk:min-h-7" @click="$emit('putBack', sentence)">Put it back<span class="sr-only">: {{ sentence }}</span></button>
      </div>
    </ReviewNote>
    <ReviewNote v-if="letter.gaps.length">
      <p class="font-bold">Not in the letter: {{ letter.gaps.join(', ') }}</p>
      <p class="text-soft">The ad asks for it, but none of your facts shows it.</p>
    </ReviewNote>
  </div>
</template>
