<script setup lang="ts">
/** What stands in a column that has nothing to show. */
defineProps<{ small?: boolean }>()
</script>

<template>
  <div class="text-soft" :class="small ? 'text-lg/[1.38]' : 'text-[21px]/[1.38] desk:text-[24px]/[1.38]'">
    <slot />
    <div v-if="$slots.action" class="mt-4"><slot name="action" /></div>
  </div>
</template>
