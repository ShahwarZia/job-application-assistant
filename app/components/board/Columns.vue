<script setup lang="ts">
/** The board on a desktop: four columns over the full height. You work in the wide one. */
const open = defineModel<StepKey>({ required: true })
const { columns, turn } = useBoard()

/** A click anywhere in a narrow column opens it, but not on what does something else there. */
function openBy({ target }: MouseEvent, step: StepKey) {
  if (!(target as Element).closest('a, button')) open.value = step
}

const shade = (step?: { key: StepKey }) => step && `var(--color-${step.key})`
</script>

<template>
  <!-- If the window is too small for the smallest columns, they scroll and nothing is cut off. -->
  <div class="flex h-dvh overflow-x-auto">
    <section
      v-for="(step, index) in STEPS" :key="step.key" :aria-label="step.label" :style="{ '--shade': shade(step) }"
      class="relative flex shrink-0 basis-0 flex-col overflow-hidden bg-(--shade) transition-[flex-grow] duration-350 motion-reduce:transition-none"
      :class="open === step.key ? 'z-2 min-w-110 grow-[2.25] shadow-column' : 'z-1 min-w-52 grow cursor-pointer'" @click="openBy($event, step.key)"
    >
      <svg v-if="index" viewBox="0 0 10 20" aria-hidden="true" class="absolute top-10 left-0 h-6.5 w-3.25" :style="{ color: shade(STEPS[index - 1]) }"><path d="M0 0l10 10L0 20z" fill="currentColor" /></svg>
      <h2 class="flex-none font-display text-[36px]/none font-extrabold whitespace-nowrap">
        <button
          type="button" class="flex w-full cursor-pointer flex-col items-start pt-8.5 pl-5.5 text-left -outline-offset-4" :class="columns[step.key].length ? 'h-53' : 'h-24'"
          :aria-expanded="open === step.key" @click="open = step.key"
        >
          {{ step.label }}
          <BoardNumber v-if="columns[step.key].length" :value="columns[step.key].length" :turn="turn === step.key" />
        </button>
      </h2>
      <!-- Each has its smallest width at once, so no text jumps while the column gets wider. -->
      <div v-if="open === step.key" class="flex min-h-0 min-w-110 flex-1 flex-col scroll-column px-5.5"><BoardWide :step="step.key" /></div>
      <div v-else class="flex min-h-0 w-52 flex-1 flex-col overflow-x-hidden scroll-column pr-4.5 pb-5 pl-5.5 [scrollbar-width:none]"><BoardNarrow :step="step.key" /></div>
    </section>
  </div>
</template>
