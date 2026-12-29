<script setup lang="ts">
import type { Letter } from '~/types'

/** Next to the text: the finished page, or the ad that the letter answers. */
const { letter } = defineProps<{ letter: Letter, views: { key: 'page' | 'ad', label: string }[], shown: boolean, locked: boolean, busy: boolean }>()
const open = defineModel<'page' | 'ad'>({ required: true })
const isApproved = computed(() => letter.state.kind === 'exported')
// After the approval, the picture comes from the PDF and has your signature, although the
// letter, and so its etag, is the same.
const version = computed(() => `${letter.etag} ${isApproved.value}`)
</script>

<template>
  <section :aria-label="open === 'page' ? 'Finished page' : 'Job ad'">
    <!-- On a phone, the tabs of the page do this. -->
    <div class="flex gap-6 pb-4.5 max-desk:hidden font-display text-[36px]/none font-extrabold">
      <button
        v-for="view in views" :key="view.key" type="button" :aria-pressed="open === view.key"
        class="relative cursor-pointer pb-2 whitespace-nowrap hover:text-primary" :class="open !== view.key && 'text-closed'" @click="open = view.key"
      >
        {{ view.label }}
        <PencilUnderline v-if="open === view.key" class="absolute -bottom-1.5 -left-1 h-3 w-16.5" />
      </button>
    </div>
    <!-- v-show, because the pictures would load again after each look at the ad. -->
    <div v-show="open === 'page'">
      <p v-for="problem in letter.problems" :key="problem" data-problem class="mb-3 font-bold first-letter:uppercase">{{ problem }}</p>
      <div class="flex flex-col gap-4" :class="busy && 'opacity-55'">
        <div v-for="number in letter.pages" :key="number" class="relative">
          <ReviewPage :run-id="letter.run_id" :number="number" :version="version" :shown="shown && open === 'page'" />
          <PencilTick v-if="isApproved && number === 1" class="pointer-events-none absolute top-[13%] right-[9.5%] w-[15%]" />
        </div>
      </div>
      <p v-if="!letter.pages" class="text-lg text-soft">The page comes when the letter is ready.</p>
      <p v-else-if="!locked" class="mt-3 text-[15px] text-soft">Your signature comes in when you approve it.</p>
    </div>
    <div v-if="open === 'ad' && letter.job" class="bg-ad px-7.5 py-6.5 text-[15px]"><BoardAd :job-ref="letter.job.ref" /></div>
  </section>
</template>
