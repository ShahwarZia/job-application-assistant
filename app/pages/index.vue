<script setup lang="ts">
const { setup, incomplete } = useSetup()
</script>

<template>
  <StartingPage v-if="!setup" />
  <PageBody v-else-if="incomplete"><FirstStart :setup="setup" /></PageBody>
  <Board v-else />
</template>
