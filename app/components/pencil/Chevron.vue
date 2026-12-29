<script setup lang="ts">
/** Points to another page: the one before with `back`, otherwise the next one. */
defineProps<{ back?: boolean }>()
</script>

<template>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="size-5 flex-none">
    <path :d="back ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'" />
  </svg>
</template>
