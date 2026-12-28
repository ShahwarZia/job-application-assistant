<script setup lang="ts">
/** A whole page (A4), made small. With `more`, another one lies behind it. */
defineProps<{ look: 'ad' | 'letter', label: string, more?: boolean }>()
defineSlots<{
  default?: () => unknown // the page as text
  picture?: () => unknown // or as a finished picture
  mark?: () => unknown // what the pencil draws on it
}>()
</script>

<template>
  <div role="img" :aria-label="label" class="relative h-59.5 w-42 flex-none">
    <div v-if="more" class="absolute inset-0 -translate-x-1.5 -translate-y-0.5 -rotate-2 bg-ad ring-1 ring-stack-back" />
    <div class="absolute inset-0 overflow-hidden" :class="look === 'ad' ? 'bg-ad' : 'bg-paper'">
      <slot v-if="$slots.picture" name="picture" />
      <!-- inert: without it, the Tab key goes into a page that nobody can read. -->
      <div v-else class="h-[842px] w-[595px] origin-top-left scale-[0.28235] [--pencil:7px]" :class="look === 'ad' ? 'px-13 py-13.5 text-[23px]/[1.42]' : 'px-15 py-14 text-base'" inert><slot /></div>
    </div>
    <slot name="mark" />
  </div>
</template>
