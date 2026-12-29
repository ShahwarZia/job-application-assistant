<script setup lang="ts">
import type { JobAd } from '~/types'

/**
 * The text of a job ad. The pencil marks your skills in it. A wave stands under the sentence that
 * asks for a language you don't speak well enough, because the app can be wrong about it.
 */
const { ad } = defineProps<{ ad: JobAd }>()
const lines = computed(() => adLines(ad.ad_text))
const pieces = computed(() => markSentences(lines.value.map(line => line.text), languageGaps(ad).map(gap => gap.sentence)))
const LOOK = {
  heading: 'mt-[0.6em] mb-[0.13em] font-bold',
  item: 'pl-[1em] -indent-[1em] before:inline-block before:w-[1em] before:indent-0 before:content-["–"]',
  text: 'mb-[0.6em]',
}
</script>

<template>
  <div lang="de" class="leading-normal wrap-anywhere">
    <component :is="line.kind === 'heading' ? 'h4' : 'p'" v-for="(line, index) in lines" :key="index" :class="LOOK[line.kind]">
      <template v-for="(piece, at) in pieces[index]" :key="at"><span v-if="piece.marked" class="pencil-wave">{{ piece.text }}</span><MarkedText v-else :text="piece.text" :words="ad.skill_hits" look="pencil-line" /></template>
    </component>
    <p v-if="ad.truncated" lang="en" class="mt-[0.6em] text-soft">The ad is longer. You find the rest on arbeitsagentur.de.</p>
  </div>
</template>
