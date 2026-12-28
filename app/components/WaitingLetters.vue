<script setup lang="ts">
/** The green number next to "Letters" in the menu: how many of them need you. */
defineProps<{ count: number }>()
</script>

<template>
  <span v-if="count" class="text-base/tight font-bold text-primary">{{ count }}<span class="sr-only"> need you</span></span>
</template>
