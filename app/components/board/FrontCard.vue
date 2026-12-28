<script setup lang="ts">
/** The card in front: a title, what you need to know about it, what you can do, and the page itself. */
defineProps<{ title: string }>()
defineSlots<{ note: () => unknown, actions: () => unknown, default: () => unknown }>()
const id = useId()
</script>

<template>
  <!-- tabindex: the focus comes here after the cards have moved. -->
  <article :aria-labelledby="id" tabindex="-1" class="flex-1 bg-paper px-6.5 pt-6 pb-10 outline-none">
    <h3 :id="id" lang="de" class="job-title font-display text-[36px]/[1.02] font-extrabold tracking-[-0.005em]">{{ title }}</h3>
    <div class="mt-1.5 text-soft"><slot name="note" /></div>
    <div class="mt-3.5 flex gap-2.5"><slot name="actions" /></div>
    <div class="relative -mx-6.5 mt-5 border-t-2 border-found px-7.5 pt-5.5"><slot /></div>
  </article>
</template>
