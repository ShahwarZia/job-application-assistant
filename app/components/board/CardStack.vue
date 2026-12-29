<script setup lang="ts" generic="Card extends { id: string, title: string }">
/**
 * Cards behind each other: the front one is whole, the others show their title. The cards
 * are a ring, `visibleCards` says which ones you see.
 */
const { step, cards } = defineProps<{ step: StepKey, cards: Card[] }>()
defineSlots<{
  front: (props: { card: Card }) => unknown
  strip?: (props: { card: Card, choose: () => void }) => unknown // if it needs more than its title
}>()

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
const wasHere = ref(false)
function leave({ target, relatedTarget }: FocusEvent) {
  // While "Write letter" loads, it is disabled and loses the focus, but you haven't left.
  if ((target as HTMLButtonElement).disabled) return
  wasHere.value = Boolean(stack.value?.contains(relatedTarget as Node | null))
}
watch(front, async () => {
  const isElsewhere = document.activeElement !== document.body && !stack.value?.contains(document.activeElement)
  if (!wasHere.value || isElsewhere) return
  await nextTick()
  // By its ID, because the card that leaves is still there too.
  const card = [...stack.value?.querySelectorAll('li') ?? []].find(({ dataset }) => dataset.card === front.value)
  card?.querySelector('article')?.focus({ preventScroll: true })
})
</script>

<template>
  <div ref="stack" class="flex flex-1 flex-col" @focusin="wasHere = true" @focusout="leave">
    <!-- The space above and below is only for the thumb. It moves nothing, because a link is inline. -->
    <p v-if="more" class="mb-2 text-center text-soft"><NuxtLink :to="step === 'found' ? '/jobs' : '/letters'" class="py-2.5 underline underline-offset-4 hover:text-primary">and {{ more }} more</NuxtLink></p>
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
        v-for="(card, index) in shown" :key="card.id" :data-card="card.id" class="relative flex flex-col" :class="index ? 'flex-none' : 'flex-1'"
        :style="{ zIndex: shown.length - index, margin: `0 ${index * 6}px` }"
      >
        <slot v-if="!index" name="front" :card="card" />
        <slot v-else name="strip" :card="card" :choose="() => choose(card.id)">
          <BoardStrip :title="card.title" @click="choose(card.id)" />
        </slot>
      </li>
    </TransitionGroup>
  </div>
</template>
