<script setup lang="ts">
/** The icon of a page. The house is filled while Home is open, as in the design. */
const { page, open } = defineProps<{ page: typeof PAGES[number], open: boolean }>()
</script>

<template>
  <svg viewBox="0 0 24 24" :fill="open && page.to === '/' ? 'currentColor' : 'none'" :stroke="open && page.to === '/' ? 'none' : 'currentColor'" stroke-width="2" aria-hidden="true" class="size-6">
    <path :d="page.icon" />
  </svg>
</template>
