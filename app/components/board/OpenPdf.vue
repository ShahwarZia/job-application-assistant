<script setup lang="ts">
defineProps<{ runId: string, size?: 'lg' }>()
</script>

<template>
  <!-- external: the server answers this address, it is no page of the app. -->
  <UButton :size="size" color="neutral" variant="outline" :to="`/api/letters/${runId}/file`" target="_blank" external>Open PDF</UButton>
</template>
