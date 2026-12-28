<script setup lang="ts">
/** The big number of a column. With a green circle, it is your turn there. */
defineProps<{ value: number, turn: boolean }>()
</script>

<template>
  <span class="relative w-max tracking-[-0.02em]" :class="turn ? 'mt-4 ml-6.25 text-[120px]/[0.8] text-primary' : 'mt-2.5 -ml-0.5 text-[132px]/[0.8]'">
    {{ value }}
    <PencilLoop v-if="turn" :thick="5.6" class="absolute -top-2.75 -left-6.5 h-29.75 w-[calc(100%+3.55rem)]" />
    <span v-if="turn" class="sr-only">your turn</span>
  </span>
</template>
