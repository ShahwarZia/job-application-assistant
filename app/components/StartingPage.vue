<script setup lang="ts">
/** What a page shows until the API answers. The page itself is ready before it. */
const { slow } = useSetup()
</script>

<template>
  <PageBody role="status">
    <PageTitle>Starting ...</PageTitle>
    <p v-if="slow" class="mt-6 text-soft">This takes longer than usual. Look into the terminal.</p>
  </PageBody>
</template>
