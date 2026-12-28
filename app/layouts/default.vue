<script setup lang="ts">
const { setup } = useSetup()
useWatchedLetters()
</script>

<template>
  <div class="flex min-h-dvh bg-ground text-ink">
    <div class="hidden desk:block"><AppMenu /></div>
    <!-- On a phone, the space at the bottom belongs to the bar. -->
    <main class="min-w-0 flex-1 pb-24 desk:pb-8">
      <p class="flex items-center justify-between px-5.5 pt-5 desk:hidden">
        <span class="font-display text-[23px]/none font-extrabold">Application assistant</span>
        <span v-if="setup?.demo" class="text-[14px] text-soft">Demo</span>
      </p>
      <div class="px-5.5 pt-4.5 desk:mx-auto desk:max-w-[1564px] desk:pt-11 desk:pr-11 desk:pl-5"><slot /></div>
    </main>
    <AppTabs class="desk:hidden" />
  </div>
</template>
