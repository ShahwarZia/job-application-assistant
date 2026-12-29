<script setup lang="ts" generic="Key extends 'text' | 'page' | 'ad'">
/** Where the text and the finished page don't fit next to each other, one of them fills the page. */
defineProps<{ tabs: { key: Key, label: string }[] }>()
const open = defineModel<Key>({ required: true })
// The same shades as what lies below.
const SHADES = { text: 'bg-you', page: 'bg-approved', ad: 'bg-found' }
</script>

<template>
  <div role="group" aria-label="View" class="grid grid-cols-[1fr_1.35fr_1fr]">
    <button
      v-for="tab in tabs" :key="tab.key" type="button" :aria-pressed="open === tab.key"
      class="min-h-12 cursor-pointer -outline-offset-4" :class="[SHADES[tab.key], open === tab.key ? 'font-bold' : 'text-soft']" @click="open = tab.key"
    >
      {{ tab.label }}
    </button>
  </div>
</template>
