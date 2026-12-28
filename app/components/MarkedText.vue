<script setup lang="ts">
/** A text in which the pencil marks some words. */
const { text, words } = defineProps<{ text: string, words: string[], look: 'pencil-line' | 'pencil-wave' }>()
</script>

<template>
  <template v-for="(piece, index) in markWords(text, words)" :key="index"><span v-if="piece.marked" :class="look">{{ piece.text }}</span><template v-else>{{ piece.text }}</template></template>
</template>
