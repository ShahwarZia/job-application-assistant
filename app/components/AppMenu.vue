<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'

/** The menu on the left. It can be small, and the browser remembers that. */
const { setup, incomplete } = useSetup()
const { columns } = useBoard()

// Without a choice of yours, the menu is small when the board needs the room.
const choice = useCookie<'small' | 'wide' | undefined>('menu', { maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
const hasRoom = useMediaQuery('(min-width: 80rem)')
const small = computed(() => choice.value ? choice.value === 'small' : !hasRoom.value)
</script>

<template>
  <nav v-if="small" aria-label="Main" class="sticky top-0 flex h-dvh w-18 flex-none flex-col items-center px-3 pt-31.5 pb-7.5">
    <NuxtLink
      v-for="page in PAGES" :key="page.to" :to="page.to" :aria-label="page.label"
      class="relative grid size-12 place-items-center hover:text-primary" :class="isOpen(page.to, $route.path) ? 'text-ink' : 'text-soft'"
    >
      <PageIcon :page="page" :open="isOpen(page.to, $route.path)" />
      <WaitingLetters v-if="page.to === '/letters'" :count="columns.you.length" class="absolute top-0 right-0.5 text-base/tight" />
      <PencilUnderline v-if="isOpen(page.to, $route.path)" short class="absolute -bottom-px h-2 w-10" />
    </NuxtLink>
    <button type="button" aria-label="Show menu" class="mt-auto grid size-12 cursor-pointer place-items-center text-soft hover:text-primary" @click="choice = 'wide'">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" class="size-5.5"><path d="M4 4v16M9 12h11M15 7l5 5-5 5" /></svg>
    </button>
  </nav>

  <nav v-else aria-label="Main" class="sticky top-0 flex h-dvh w-47 flex-none flex-col pt-12 pr-5 pb-7.5 pl-9">
    <p class="mb-6.5 font-display text-[27px]/[0.92] font-extrabold">Application<br>assistant</p>
    <NuxtLink
      v-for="page in PAGES" :key="page.to" :to="page.to"
      class="relative flex min-h-11.5 items-center text-[19px] hover:text-primary" :class="isOpen(page.to, $route.path) ? 'font-bold text-ink' : 'text-soft'"
    >
      {{ page.label }}
      <WaitingLetters v-if="page.to === '/letters'" :count="columns.you.length" class="ml-2" />
      <PencilUnderline v-if="isOpen(page.to, $route.path)" class="absolute bottom-0.5 -left-1 h-3 w-16.5" />
    </NuxtLink>
    <div class="mt-auto text-[14px]/[1.4] text-soft">
      <p v-if="setup?.demo"><strong class="text-ink">Demo:</strong> fictional person, recorded letters from a small AI model</p>
      <p v-else-if="incomplete"><strong class="text-ink">Just looking?</strong><br>Start the demo with pnpm demo</p>
    </div>
    <button type="button" class="mt-1.5 min-h-11 cursor-pointer self-start text-[15px] text-soft hover:text-primary" @click="choice = 'small'">Hide menu</button>
  </nav>
</template>
