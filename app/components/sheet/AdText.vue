<script setup lang="ts">
import type { JobAd } from '~/types'

/** The text of a job ad. The pencil marks your skills in it. */
const { ad } = defineProps<{ ad: JobAd }>()
const lines = computed(() => adLines(ad.ad_text))
const LOOK = {
  heading: 'mt-[0.6em] mb-[0.13em] font-bold',
  item: 'pl-[1em] -indent-[1em] before:inline-block before:w-[1em] before:indent-0 before:content-["–"]',
  text: 'mb-[0.6em]',
}
</script>

<template>
  <div lang="de" class="leading-normal wrap-anywhere">
    <component :is="line.kind === 'heading' ? 'h4' : 'p'" v-for="(line, index) in lines" :key="index" :class="LOOK[line.kind]">
      <MarkedText :text="line.text" :words="ad.skill_hits" look="pencil-line" />
    </component>
    <p v-if="ad.truncated" lang="en" class="mt-[0.6em] text-soft">The ad is longer. You find the rest on arbeitsagentur.de.</p>
  </div>
</template>
