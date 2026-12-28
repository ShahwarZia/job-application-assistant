<script setup lang="ts">
import type { Letter } from '~/types'

/** The letter as on paper. Each paragraph is a row, with what stands behind it next to it. */
const { fields, locked } = defineProps<{ letter: Letter, fields: Field[], locked: boolean }>()
const heading = computed(() => fields.filter(field => field.kind !== 'text'))
const paragraphs = computed(() => fields.filter(field => field.kind === 'text'))

// The paragraph that you look at. Below each other, only the cursor counts: there the facts
// push the text down, and it would jump under the mouse.
const isDesk = useIsDesk()
const hovered = ref<number>()
const focused = ref<number>()
const open = computed(() => (isDesk.value ? hovered.value : undefined) ?? focused.value)
</script>

<template>
  <section aria-label="Text of the letter" class="text-base/normal desk:text-[15px]/normal">
    <!-- The notes stand next to all three parts of the heading. If they need more room, the
         last part gets higher, and never the space between the address and the subject. -->
    <div class="max-w-240 desk:grid desk:grid-cols-[minmax(0,1.8fr)_minmax(13rem,1fr)] desk:grid-rows-[auto_auto_1fr]">
      <template v-for="field in heading" :key="field.kind">
        <ReviewSheet :field="field" class="desk:col-start-1" />
        <ReviewHints
          v-if="field.kind === 'recipient'" :letter="letter" :asks-for-address="letter.has_address_from_ad && !locked"
          class="bg-paper px-6.5 not-empty:pb-3.5 desk:col-start-2 desk:row-span-3 desk:row-start-1 desk:bg-transparent desk:px-3.5 desk:pt-7.5"
        />
      </template>
    </div>
    <div
      v-for="(paragraph, index) in paragraphs" :key="index" class="max-w-240 desk:grid desk:grid-cols-[minmax(0,1.8fr)_minmax(13rem,1fr)]"
      @mouseenter="hovered = index" @mouseleave="hovered = undefined" @focusin="focused = index" @focusout="focused = undefined"
    >
      <ReviewSheet :field="paragraph" />
      <div class="bg-paper px-6.5 pt-0.5 not-empty:pb-3.5 desk:bg-transparent desk:px-3.5 desk:pt-2 desk:pb-1.75">
        <ReviewSource :paragraph="paragraph" :facts="letter.facts" :open="open === index" :pale="open !== undefined && open !== index" />
      </div>
    </div>
    <div class="max-w-240 desk:grid desk:grid-cols-[minmax(0,1.8fr)_minmax(13rem,1fr)]"><ReviewSheet /></div>
  </section>
</template>
