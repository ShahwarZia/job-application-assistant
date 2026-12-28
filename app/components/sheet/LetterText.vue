<script setup lang="ts">
import type { Letter } from '~/types'

/**
 * A letter as text and not as the finished page, so it can be read in any width. All sizes
 * are in em, so a small page only needs a smaller font.
 */
defineProps<{ letter: Letter, address?: boolean }>()
</script>

<template>
  <div lang="de" class="font-letter leading-normal wrap-anywhere text-letter">
    <template v-if="letter.sender">
      <p class="text-[1.6em]/[1.2] font-semibold">{{ letter.sender.name }}</p>
      <p class="mb-[1.4em] text-letter-soft">{{ letter.sender.address }}</p>
    </template>
    <p v-if="address" class="mb-[1.8em] whitespace-pre-line">{{ letter.recipient.join('\n') }}</p>
    <p class="mb-[0.9em] text-[1.08em] font-semibold">{{ letter.subject[0] }}</p>
    <p v-for="(paragraph, index) in letter.paragraphs" :key="index" class="mb-[0.72em] whitespace-pre-line">
      <!-- A problem without words is about the whole paragraph. -->
      <MarkedText :text="paragraph.text" :words="paragraph.problems.map(problem => problem.words || paragraph.text)" look="pencil-wave" />
    </p>
  </div>
</template>
