<script setup lang="ts">
/** The top edge of a card that lies behind the front one. */
defineProps<{ title: string }>()
</script>

<template>
  <!-- Half paper, half the shade of the column. Not transparent, or moving cards would shine through. -->
  <button
    type="button" lang="de"
    class="min-h-11 cursor-pointer truncate border-t border-paper/90 bg-[color-mix(in_srgb,var(--color-paper),var(--shade))] px-5.5 text-left font-bold -outline-offset-4 hover:text-primary"
  >
    {{ title }}
  </button>
</template>
