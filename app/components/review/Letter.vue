<script setup lang="ts">
import type { Letter } from '~/types'

/**
 * The letter as on paper. Each paragraph is a row, with what stands behind it next to it.
 * `asks` is false when it is too late for an answer: the letter is written, or approved.
 */
const { fields, locked } = defineProps<{ letter: Letter, fields: Field[], locked: boolean, asks: boolean }>()
defineEmits<{ type: [index: number, text: string], enter: [index: number], leave: [], putBack: [sentence: string] }>()
const LABELS = { recipient: 'Company and address', subject: 'Subject', reference: 'Second line of the subject' }

// With their index in `fields`, because the paragraphs come after the heading.
const all = computed(() => fields.map((field, index) => ({ field, index })))
const heading = computed(() => all.value.flatMap(({ field, index }) => field.kind === 'text' ? [] : [{ field, index, label: LABELS[field.kind] }]))
const paragraphs = computed(() => all.value.filter(({ field }) => field.kind === 'text').map((one, index) => ({ ...one, label: `Paragraph ${index + 1}` })))

// The paragraph that you look at. Below each other, only the cursor counts: there the facts
// push the text down, and it would jump under the mouse.
const isDesk = useIsDesk()
const hovered = ref<number>()
const focused = ref<number>()
const afterPress = useAfterPress()
const look = (index?: number) => afterPress(() => { focused.value = index })
const open = computed(() => (isDesk.value ? hovered.value : undefined) ?? focused.value)
</script>

<template>
  <section aria-label="Text of the letter" class="text-base/normal desk:text-[15px]/normal">
    <!-- The notes stand next to all three parts of the heading. If they need more room, the
         last part gets higher, and never the space between the address and the subject. -->
    <div class="max-w-240 desk:grid desk:grid-cols-[minmax(0,1.8fr)_minmax(13rem,1fr)] desk:grid-rows-[auto_auto_1fr]">
      <template v-for="{ field, index, label } in heading" :key="index">
        <ReviewSheet :field="field" :label="label" :locked="locked" class="desk:col-start-1" @type="$emit('type', index, $event)" @enter="$emit('enter', index)" @leave="$emit('leave')" />
        <ReviewHints
          v-if="field.kind === 'recipient'" :letter="letter" :asks="asks"
          class="bg-paper px-6.5 not-empty:pb-3.5 desk:col-start-2 desk:row-span-3 desk:row-start-1 desk:bg-transparent desk:px-3.5 desk:pt-7.5"
          @put-back="$emit('putBack', $event)"
        />
      </template>
    </div>
    <div
      v-for="{ field, index, label } in paragraphs" :key="index" class="max-w-240 desk:grid desk:grid-cols-[minmax(0,1.8fr)_minmax(13rem,1fr)]"
      @mouseenter="hovered = index" @mouseleave="hovered = undefined" @focusin="look(index)" @focusout="look(undefined)"
    >
      <ReviewSheet :field="field" :label="label" :locked="locked" @type="$emit('type', index, $event)" @enter="$emit('enter', index)" @leave="$emit('leave')" />
      <div class="bg-paper px-6.5 pt-0.5 not-empty:pb-3.5 desk:bg-transparent desk:px-3.5 desk:pt-2 desk:pb-1.75">
        <ReviewSource :paragraph="field" :facts="letter.facts" :open="open === index" :pale="open !== undefined && open !== index" />
      </div>
    </div>
    <div class="max-w-240 desk:grid desk:grid-cols-[minmax(0,1.8fr)_minmax(13rem,1fr)]"><ReviewSheet /></div>
  </section>
</template>
