<script setup lang="ts">
/** A whole page (A4), made small. With `more`, another one lies behind it. */
defineProps<{ label: string, more?: boolean }>()
</script>

<template>
  <div role="img" :aria-label="label" class="relative h-59.5 w-42 flex-none">
    <div v-if="more" class="absolute inset-0 -translate-x-1.5 -translate-y-0.5 -rotate-2 bg-ad ring-1 ring-stack-back" />
    <div class="absolute inset-0 overflow-hidden bg-ad">
      <!-- inert: without it, the Tab key goes into a page that nobody can read. -->
      <div class="h-[842px] w-[595px] origin-top-left scale-[0.28235] px-13 py-13.5 text-[23px]/[1.42] [--pencil:7px]" inert><slot /></div>
    </div>
  </div>
</template>
