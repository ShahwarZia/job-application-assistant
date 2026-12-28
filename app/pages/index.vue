<script setup lang="ts">
const { setup, slow, incomplete } = useSetup()
</script>

<template>
  <PageBody v-if="!setup" role="status">
    <PageTitle>Starting ...</PageTitle>
    <p v-if="slow" class="mt-6 text-soft">This takes longer than usual. Look into the terminal.</p>
  </PageBody>
  <PageBody v-else-if="incomplete"><FirstStart :setup="setup" /></PageBody>
  <Board v-else />
</template>
