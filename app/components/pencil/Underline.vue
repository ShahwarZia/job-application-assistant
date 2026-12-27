<script setup lang="ts">
/** The line under the open page: long under a word, short under an icon. */
const { short = false } = defineProps<{ short?: boolean }>()
</script>

<template>
  <svg :viewBox="short ? '0 0 46 8' : '0 0 66 12'" aria-hidden="true" fill="none" class="text-primary">
    <path :d="short ? 'M2 5c12-3 28-3 42 0' : 'M2 7c14-4 31-5 43-4 7 .6 13 1.500 18 2'" stroke="currentColor" stroke-width="3.400" stroke-linecap="round" />
  </svg>
</template>
