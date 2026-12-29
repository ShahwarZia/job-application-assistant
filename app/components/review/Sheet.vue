<script setup lang="ts">
/** A strip of the white page with one part of the letter. Without a field, it is the end of the page. */
defineProps<{ field?: Field, label?: string, locked?: boolean }>()
defineEmits<{ type: [text: string], enter: [], leave: [] }>()
const LOOK = {
  recipient: 'pt-7.5 pb-4',
  subject: 'pt-1.75 font-semibold',
  // Never less than 16 px on a phone, or it zooms into the page as soon as you tap the field.
  reference: 'pb-3 desk:text-[0.93em]',
  text: 'py-1.75',
}
</script>

<template>
  <!-- The shadow closes the thin line that a screen with 150 % scaling shows between two strips. -->
  <div
    class="bg-paper px-6.5 font-letter text-letter shadow-[0_1px_var(--color-paper)] desk:px-8.5"
    :class="[field ? LOOK[field.kind] : 'min-h-8.5', field && !locked && 'focus-within:bg-paper-typing not-focus-within:hover:bg-paper-near']"
  >
    <ReviewTextField
      v-if="field" :model-value="field.text" :label="label ?? ''" :words="wrongWords(field)" :locked="locked ?? false"
      @update:model-value="$emit('type', $event)" @focusin="$emit('enter')" @focusout="$emit('leave')"
    />
  </div>
</template>
