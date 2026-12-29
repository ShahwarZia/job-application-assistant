<script setup lang="ts">
/** A column of Home as a band over the whole page, with all its letters below each other. */
defineProps<{ step: { key: StepKey, label: string }, count: number }>()
</script>

<template>
  <section
    :aria-label="step.label" :style="{ background: `var(--color-${step.key})` }"
    class="px-5 pt-5 pb-6 last:flex-1 max-desk:last:pb-24 desk:grid desk:min-h-53 desk:grid-cols-[13rem_minmax(0,1fr)] desk:px-5.5 desk:pt-8.5 desk:pb-7"
  >
    <h2 class="flex items-end justify-between font-display text-[36px]/none font-extrabold whitespace-nowrap desk:block">
      {{ step.label }}
      <BoardNumber :value="count" :turn="step.key === 'you'" class="block max-desk:hidden" />
      <span class="text-[45px]/[0.86] desk:hidden" :class="step.key === 'you' && 'text-primary'">{{ count }}</span>
    </h2>
    <ul class="mt-3 desk:mt-0 desk:pr-5.5"><slot /></ul>
  </section>
</template>
