<script setup lang="ts">
/** A strip of the white page with one part of the letter. */
defineProps<{ field?: Field }>()
const LOOK = {
  recipient: 'pt-7.5 pb-4',
  subject: 'pt-1.75 font-semibold',
  reference: 'pb-3 text-[0.93em]',
  text: 'py-1.75',
}
</script>

<template>
  <!-- The shadow closes the thin line that a screen with 150 % scaling shows between two strips. -->
  <div class="bg-paper px-6.5 font-letter text-letter shadow-[0_1px_var(--color-paper)] desk:px-8.5" :class="field ? LOOK[field.kind] : 'min-h-8.5'">
    <p v-if="field" lang="de" class="wrap-anywhere whitespace-pre-line"><MarkedText :text="field.text" :words="wrongWords(field)" look="pencil-wave" /></p>
  </div>
</template>
