<script setup lang="ts">
import type { Letter, LetterParagraph } from '~/types'

/**
 * What stands behind a paragraph: only the places, and with `open` their facts too. With a
 * problem, the reason and all facts are always there, because you have to compare them.
 */
const { paragraph, facts, open, pale } = defineProps<{ paragraph: LetterParagraph, facts: Letter['facts'], open: boolean, pale: boolean }>()
const places = computed(() => factsByPlace(paragraph.facts, facts))
const isWrong = computed(() => paragraph.problems.length > 0)
</script>

<template>
  <div v-if="places.length || isWrong" class="relative">
    <!-- Keeps the room for the names, because on a desktop the note itself needs none. So the
         letter doesn't move when the facts open: they lie over the notes below. -->
    <ReviewNote v-if="!isWrong" aria-hidden="true" class="invisible max-desk:hidden"><p v-for="place in places" :key="place.name">{{ place.name }}</p></ReviewNote>
    <ReviewNote :mark="isWrong ? 'wave' : 'tick'" :class="[!isWrong && 'inset-x-0 top-0 desk:absolute', open && !isWrong && 'desk:z-5 desk:bg-you desk:pb-5']">
      <p v-for="problem in paragraph.problems" :key="problem.words + problem.reason" data-problem class="mb-1.5 font-bold first-letter:uppercase">{{ problem.reason }}<template v-if="problem.typed">. Please check it</template></p>
      <div class="transition-opacity duration-150 motion-reduce:transition-none" :class="pale && 'desk:opacity-0'">
        <div v-for="place in places" :key="place.name" :class="(open || isWrong) && 'not-last:mb-2.5'">
          <p v-if="isWrong" class="text-soft">{{ place.name }}</p>
          <button v-else type="button" class="block cursor-pointer text-left text-soft" :aria-expanded="open">{{ place.name }}</button>
          <template v-if="open || isWrong">
            <p v-for="fact in place.facts" :key="fact.id" class="mt-1"><span class="mr-1.5 text-[12px] text-soft">{{ fact.id }}</span>{{ fact.text }}</p>
          </template>
        </div>
      </div>
    </ReviewNote>
  </div>
</template>
