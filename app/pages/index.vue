<script setup lang="ts">
const { setup, slow, incomplete } = useSetup()
</script>

<template>
  <div v-if="!setup" role="status">
    <PageTitle>Starting ...</PageTitle>
    <p v-if="slow" class="mt-6 text-soft">This takes longer than usual. Look into the terminal.</p>
  </div>
  <FirstStart v-else-if="incomplete" :setup="setup" />
  <PageTitle v-else>Everything is ready</PageTitle>
</template>
