<script setup lang="ts">
import type { Letter, LetterParagraph } from '~/types'

/**
 * What stands behind a paragraph: only the places, and with `open` their facts too. On a
 * phone, a tap opens them: they push the text down, so they must not follow the cursor. The
 * reason of a problem is always there. Its facts open like all others.
 */
const { paragraph, facts, open, pale } = defineProps<{ paragraph: LetterParagraph, facts: Letter['facts'], open: boolean, pale: boolean }>()
const places = computed(() => factsByPlace(paragraph.facts, facts))
const isWrong = computed(() => paragraph.problems.length > 0)
const isDesk = useIsDesk()
const isTapped = ref(false) // not the focus: on an iPhone, a button doesn't get it
const isOpen = computed(() => isDesk.value ? open : isTapped.value)
</script>

<template>
  <div v-if="places.length || isWrong" class="relative max-desk:-mt-1.75 max-desk:-mb-3.5 max-desk:pt-1.75 max-desk:pb-3.5" @click="isTapped = !isTapped">
    <!-- The whole box takes the tap, because a name alone is too small for a finger. -->
    <!-- Keeps the room for the names, because on a desktop the note itself needs none. So the
         letter doesn't move when the facts open: they lie over the notes below. -->
    <ReviewNote v-if="!isWrong" aria-hidden="true" class="invisible max-desk:hidden"><p v-for="place in places" :key="place.name">{{ place.name }}</p></ReviewNote>
    <ReviewNote :mark="isWrong ? 'wave' : 'tick'" :class="[!isWrong && 'inset-x-0 top-0 desk:absolute', open && !isWrong && 'desk:z-5 desk:bg-you desk:pb-5']">
      <p v-for="problem in paragraph.problems" :key="problem.words + problem.reason" data-problem class="mb-1.5 font-bold first-letter:uppercase">{{ problem.reason }}<template v-if="problem.typed">. Please check it</template></p>
      <div v-if="places.length" :class="isWrong && 'relative'">
        <!-- With a reason, only the part below it lies over the next notes, so it keeps its own room. -->
        <div v-if="isWrong" aria-hidden="true" class="invisible max-desk:hidden"><p v-for="place in places" :key="place.name">{{ place.name }}</p></div>
        <div :class="[isWrong && 'top-0 right-0 -left-9.5 desk:absolute desk:pl-9.5', isWrong && open && 'desk:z-5 desk:bg-you desk:pb-5']">
          <div class="transition-opacity duration-150 motion-reduce:transition-none" :class="pale && 'desk:opacity-0'">
            <div v-for="place in places" :key="place.name" :class="isOpen && 'not-last:mb-2.5'">
              <button type="button" class="block cursor-pointer text-left text-soft" :aria-expanded="isOpen">{{ place.name }}</button>
              <template v-if="isOpen">
                <p v-for="fact in place.facts" :key="fact.id" class="mt-1"><span class="mr-1.5 text-[12px] text-soft">{{ fact.id }}</span>{{ fact.text }}</p>
              </template>
            </div>
          </div>
        </div>
      </div>
    </ReviewNote>
  </div>
</template>
