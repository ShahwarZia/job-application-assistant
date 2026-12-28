<script setup lang="ts">
/**
 * A part of the letter that you change right where it stands.
 *
 * A textarea can't mark single words. So the same text stands behind it, invisible, in the same
 * font and width. This copy carries the wave, and it gives the textarea its height.
 */
defineProps<{ label: string, words: string[], locked: boolean }>()
const text = defineModel<string>({ required: true })
</script>

<template>
  <div class="relative wrap-anywhere whitespace-pre-wrap">
    <!-- The sign at the end has no width. Without it, an empty last line would have no height. -->
    <div aria-hidden="true" class="text-transparent"><MarkedText :text="text" :words="words" look="pencil-wave" />&#8203;</div>
    <!-- No spell check: it takes the language of the device, and would underline each German word. -->
    <textarea
      v-model="text" lang="de" spellcheck="false" rows="1" :aria-label="label" :placeholder="label" :readonly="locked"
      class="absolute inset-0 size-full resize-none overflow-hidden wrap-anywhere whitespace-pre-wrap outline-none placeholder:text-closed"
    />
  </div>
</template>
