<script setup lang="ts">
/** The circle around the big number of a step. It gets as wide as the number needs. */
const { thick } = defineProps<{ thick: number }>()
</script>

<template>
  <svg viewBox="0 0 116 138" preserveAspectRatio="none" aria-hidden="true" fill="none" class="text-primary">
    <path d="M76 9C38 1 7 27 6 68c-1 38 24 63 56 61 30-2 49-32 47-68C107 25 84 4 50 13" stroke="currentColor" :stroke-width="thick" stroke-linecap="round" vector-effect="non-scaling-stroke" />
  </svg>
</template>
