<script setup lang="ts">
/**
 * One step of the first start. On the desktop the steps stand next to each other, on a
 * phone below each other, with a small sheet and a shorter text.
 */
defineProps<{
  number?: number
  title: string
  what: string
  text: string
  phoneText: string
  done?: boolean
  now?: boolean
  last?: boolean
}>()
defineSlots<{ sheet: () => unknown, default?: () => unknown }>()
</script>

<template>
  <li class="grid grid-cols-[40px_minmax(0,1fr)_70px] grid-rows-[auto_1fr] gap-x-3.5 desk:flex desk:flex-col" :aria-current="now ? 'step' : undefined">
    <div aria-hidden="true" class="row-span-2 flex flex-col items-center font-display text-[32px]/none font-extrabold desk:hidden">
      <PencilCircle v-if="now">{{ number }}</PencilCircle>
      <PencilTick v-else-if="done" class="h-7 w-8.5 flex-none" />
      <template v-else>{{ number }}</template>
      <svg v-if="!last" viewBox="0 0 10 100" preserveAspectRatio="none" fill="none" class="my-1.5 h-0 min-h-0 w-2.5 grow basis-0 text-line"><path d="M5 1C3 30 7 65 5 99" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" vector-effect="non-scaling-stroke" /></svg>
    </div>
    <div class="col-start-2 row-start-1 flex min-w-0 items-center gap-3 pt-[3px] pb-[5px] desk:h-11.5 desk:py-0">
      <h2 class="font-display text-[30px]/none font-extrabold whitespace-nowrap desk:flex desk:items-center desk:text-[34px]/none">
        <!-- On a phone, the number stands in the column on the left. -->
        <span class="hidden desk:contents">
          <PencilCircle v-if="now" class="mr-[9px]">{{ number }}</PencilCircle>
          <PencilTick v-else-if="done" class="mr-[9px] h-7 w-8.5 flex-none" />
          <span v-else-if="number" class="whitespace-pre">{{ `${number} ` }}</span>
        </span>
        {{ title }}
        <span v-if="done" class="sr-only">(done)</span>
      </h2>
      <PencilArrow v-if="!last" class="-mr-6 mt-1 hidden desk:flex" />
    </div>
    <!--
      One drawing for all sizes: its parts are measured in cqw, a hundredth of the sheet's
      width. On a wide but low window the sheet gets shorter, so the text below stays visible.
    -->
    <div aria-hidden="true" class="@container relative col-start-3 row-span-2 row-start-1 mb-5 aspect-[232/328] w-full self-start desk:mt-3.5 desk:mb-0 desk:max-h-[max(15rem,calc(100dvh-var(--around-sheet)))]">
      <slot name="sheet" />
    </div>
    <div class="col-start-2 row-start-2 pb-7.5 text-[15px] text-soft desk:mt-5 desk:pb-0 desk:text-[16px]">
      <h3 class="mb-1 hidden text-[18px]/[1.22] font-bold text-ink desk:block">{{ what }}</h3>
      <p class="hidden desk:block">{{ text }}</p>
      <p class="desk:hidden">{{ phoneText }}</p>
      <div v-if="now" class="mt-3 text-ink desk:mt-3.5"><slot /></div>
    </div>
  </li>
</template>
