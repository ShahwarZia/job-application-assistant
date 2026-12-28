<script setup lang="ts">
/** The board where four columns don't fit: the steps are a strip on top, and one fills the page. */
const open = defineModel<StepKey>({ required: true })
const { columns, turn } = useBoard()
const label = computed(() => STEPS.find(step => step.key === open.value)!.label)

function show(step: StepKey) {
  open.value = step
  window.scrollTo(0, 0) // the strip stays in sight, so you can be far down in another letter
}
</script>

<template>
  <div class="mt-3.5 flex flex-1 flex-col bg-(--shade)" :style="{ '--shade': `var(--color-${open})` }">
    <div role="group" aria-label="Steps" class="sticky top-0 z-10 flex h-23 flex-none">
      <button
        v-for="step in STEPS" :key="step.key" type="button" :aria-expanded="open === step.key" :style="{ background: `var(--color-${step.key})` }"
        class="flex min-w-0 basis-0 cursor-pointer flex-col justify-end gap-2 overflow-hidden pb-3 pl-3 text-left whitespace-nowrap -outline-offset-4 transition-[flex-grow] duration-300 motion-reduce:transition-none"
        :class="open === step.key ? 'grow-[1.9]' : 'grow'" @click="show(step.key)"
      >
        <span
          class="relative w-max font-display leading-[0.86] font-extrabold"
          :class="[open === step.key ? 'text-[45px]' : 'text-[34px]', turn === step.key ? 'text-primary' : !columns[step.key].length && 'text-nothing', { 'ml-4': open === step.key && turn === step.key }]"
        >
          {{ columns[step.key].length }}
          <PencilLoop v-if="open === step.key && turn === step.key" :thick="3.4" class="absolute -top-2 -left-4 h-13.25 w-[calc(100%+2rem)]" />
        </span>
        <span :class="open === step.key ? 'text-[17px]/[1.15] font-bold' : 'text-[clamp(11px,3.6vw,14px)]/[1.15]'">{{ open === step.key ? step.label : step.short }}</span>
        <span v-if="turn === step.key" class="sr-only">your turn</span>
      </button>
    </div>
    <!-- On a tablet, the lines of a letter would get too long to read. The bar covers the bottom. -->
    <section :key="open" :aria-label="label" class="mx-auto flex w-full max-w-160 flex-1 flex-col px-4 pt-5 pb-19.5">
      <h2 class="sr-only">{{ label }}</h2>
      <BoardWide :step="open" />
    </section>
  </div>
</template>
