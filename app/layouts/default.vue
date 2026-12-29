<script setup lang="ts">
const { setup } = useSetup()
useWatchedLetters()
</script>

<template>
  <div class="flex min-h-dvh bg-ground text-ink">
    <div class="hidden desk:block"><AppMenu /></div>
    <main class="flex min-w-0 flex-1 flex-col">
      <p v-if="!$route.meta.hasNoBar" class="flex items-center justify-between px-5.5 pt-5 desk:hidden">
        <span class="font-display text-[23px]/none font-extrabold">Application assistant</span>
        <span v-if="setup?.demo" class="text-[14px] text-soft">Demo</span>
      </p>
      <slot />
    </main>
    <AppTabs v-if="!$route.meta.hasNoBar" class="desk:hidden" />
  </div>
</template>
