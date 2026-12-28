<script setup lang="ts">
/** The top edge of a card that lies behind the front one. The slot is for a button next to it. */
defineProps<{ title: string, note?: string }>()
defineEmits<{ click: [] }>()
</script>

<template>
  <!-- Half paper, half the shade of the column. Not transparent, or moving cards would shine through. -->
  <div class="flex items-center border-t border-paper/90 bg-[color-mix(in_srgb,var(--color-paper),var(--shade))]" :class="{ 'pr-3.5 desk:pr-4.5': $slots.default }">
    <button type="button" class="min-w-0 flex-1 cursor-pointer px-5.5 text-left -outline-offset-4" :class="note ? 'min-h-16.25 leading-[1.28]' : 'min-h-10.75'" @click="$emit('click')">
      <span lang="de" class="block truncate font-bold hover:text-primary">{{ title }}</span>
      <span v-if="note" class="block truncate text-soft">{{ note }}</span>
    </button>
    <slot />
  </div>
</template>
