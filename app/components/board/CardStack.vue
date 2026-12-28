<script setup lang="ts" generic="Card extends { id: string, title: string }">
/**
 * Cards behind each other: the front one is whole, the others show their title. The cards
 * are a ring, `visibleCards` says which ones you see.
 */
const { step, cards } = defineProps<{ step: StepKey, cards: Card[] }>()
defineSlots<{ front: (props: { card: Card }) => unknown }>()

const isDesk = useIsDesk()
const ids = computed(() => cards.map(card => card.id))
const { front, choose } = useFrontCard(step, () => ids.value)
const shown = computed(() => visibleCards(ids.value, front.value, isDesk.value ? 6 : 4) // a phone needs the room for the buttons
  .map(id => cards.find(card => card.id === id)!))
const more = computed(() => cards.length - shown.value.length)

// Also the one that you haven't picked yourself. Otherwise a new letter or a new search
// could put another card in front of the one that you are reading.
watch([front, ids], () => { if (front.value) choose(front.value) }, { immediate: true })

// The button that you have pressed is gone when the cards have moved. So the keyboard goes on
// in the new front card, and not at the start of the page.
const stack = useTemplateRef('stack')
watch(front, async () => {
  if (!stack.value?.contains(document.activeElement)) return
  await nextTick()
  stack.value.querySelector<HTMLElement>('article')?.focus({ preventScroll: true })
})
</script>

<template>
  <div ref="stack" class="flex flex-1 flex-col">
    <p v-if="more" class="mb-2 text-center text-soft">and {{ more }} more</p>
    <!--
      Each card moves to its new place: Vue notes the old place and lets it slide from there.
      The nearer card lies on top. So a card that goes to the back passes behind the others,
      and one that comes back to you passes in front of them.
    -->
    <TransitionGroup
      tag="ul" class="flex flex-1 flex-col-reverse"
      move-class="transition-transform duration-300 motion-reduce:transition-none"
      enter-active-class="transition-opacity duration-300 motion-reduce:transition-none" enter-from-class="opacity-0"
      leave-active-class="hidden"
    >
      <li
        v-for="(card, index) in shown" :key="card.id" class="relative flex flex-col" :class="index ? 'flex-none' : 'flex-1'"
        :style="{ zIndex: shown.length - index, margin: `0 ${index * 6}px` }"
      >
        <slot v-if="!index" name="front" :card="card" />
        <BoardStrip v-else :title="card.title" @click="choose(card.id)" />
      </li>
    </TransitionGroup>
  </div>
</template>
