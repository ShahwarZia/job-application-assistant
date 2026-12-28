<script setup lang="ts">
const { columns } = useBoard()
</script>

<template>
  <!-- The menu of a phone: a bar at the bottom edge. -->
  <nav aria-label="Main" class="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 bg-paper px-2.5 pt-2 pb-[max(16px,env(safe-area-inset-bottom))] text-[13px]">
    <NuxtLink
      v-for="page in PAGES" :key="page.to" :to="page.to"
      class="relative flex min-h-13.5 flex-col items-center justify-center gap-[3px]" :class="isOpen(page.to, $route.path) ? 'font-bold text-ink' : 'text-soft'"
    >
      <PageIcon :page="page" :open="isOpen(page.to, $route.path)" />
      {{ page.label }}
      <WaitingLetters v-if="page.to === '/letters'" :count="columns.you.length" class="absolute -top-0.5 left-[60%] text-base/tight" />
      <PencilUnderline v-if="isOpen(page.to, $route.path)" short class="absolute -bottom-1.5 h-2 w-11.5" />
    </NuxtLink>
  </nav>
</template>
