<script setup lang="ts">
/**
 * What the pencil says about a part of the letter. The mark has a column of its own, at the
 * height of the first line. On the edge of the text, it would be wrong in a smaller window.
 */
defineProps<{ mark?: 'tick' | 'question' | 'wave' }>()
</script>

<template>
  <div class="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-2.5 text-[14px]/[1.38]">
    <span class="flex h-[1.38em] items-center justify-center">
      <PencilTick v-if="mark === 'tick'" class="w-7 flex-none" />
      <PencilQuestion v-else-if="mark === 'question'" class="h-6 flex-none" />
      <PencilWave v-else-if="mark === 'wave'" class="w-7 flex-none" />
    </span>
    <div class="min-w-0 wrap-anywhere"><slot /></div>
  </div>
</template>
