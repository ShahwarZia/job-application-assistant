<script setup lang="ts">
import { useSortable } from '@vueuse/integrations/useSortable'

/**
 * Words in your own order: pull one to its place, or move it with the arrow keys. `what` is one
 * of them, for example "skill".
 */
const words = defineModel<string[]>({ required: true })
const { what, max, maxLength } = defineProps<{ what: string, max: number, maxLength: number }>()
const list = useTemplateRef('list')
const added = ref('')
const said = ref('') // for a screen reader
const isFull = computed(() => words.value.length >= max)

const OPTIONS = {
  animation: 150, ghostClass: 'opacity-30', filter: 'button', preventOnFilter: false,
  // On a phone, a short hold starts it. Otherwise nobody could scroll over the words.
  delay: 200, delayOnTouchOnly: true, touchStartThreshold: 5,
  // After a swipe over a word, SortableJS misses `pointercancel`, and then the next hold does
  // nothing. With touch events it works. The types of SortableJS don't know this option.
  supportPointer: false,
  // SortableJS moves the word itself, on every device. Safari on an iPad says that it is a Mac, and
  // then SortableJS would leave the dragging to the browser, which doesn't work with a finger.
  forceFallback: true,
  fallbackTolerance: 5, // or a click that moves a little would already be a drag
}
useSortable(list, words, OPTIONS)

async function focusOn(place: number) {
  await nextTick()
  ;(list.value?.children[place] as HTMLElement | undefined)?.focus()
}

function move(from: number, by: number) {
  const to = from + by
  if (to < 0 || to >= words.value.length) return
  const next = [...words.value]
  next.splice(to, 0, ...next.splice(from, 1))
  words.value = next
  said.value = `${next[to]}, place ${to + 1} of ${next.length}`
  return focusOn(to)
}

function remove(place: number) {
  words.value = words.value.filter((_, i) => i !== place)
  return focusOn(Math.min(place, words.value.length - 1)) // the button that had the focus is gone
}

function add() {
  const word = added.value.trim()
  const isKnown = words.value.some(other => other.toLowerCase() === word.toLowerCase())
  if (word && !isKnown && !isFull.value) words.value = [...words.value, word]
  if (word) said.value = isKnown ? `${word} is there already` : `${word} added`
  added.value = ''
}
</script>

<template>
  <div>
    <ul ref="list" :aria-label="`Your ${what}s in order`" class="flex flex-wrap gap-2">
      <li
        v-for="(word, i) in words" :key="word" tabindex="0" :aria-label="`${word}, place ${i + 1}. Move it with the arrow keys`"
        class="flex min-h-11 max-w-full cursor-grab touch-manipulation items-center gap-1 rounded-md bg-paper pl-3.5 select-none focus-visible:outline-2 focus-visible:outline-primary"
        @keydown.left.prevent="move(i, -1)" @keydown.right.prevent="move(i, 1)"
      >
        <span class="min-w-0 wrap-anywhere">{{ word }}</span>
        <button type="button" :aria-label="`Remove ${word}`" class="grid size-10 flex-none cursor-pointer place-items-center text-soft hover:text-ink" @click="remove(i)" @keydown.stop>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" class="size-4"><path d="M5 5l14 14M19 5L5 19" /></svg>
        </button>
      </li>
    </ul>
    <p role="status" class="sr-only">{{ said }}</p>
    <!-- blur: otherwise a word that you have typed and not added would be missing after "Save". -->
    <form class="flex max-w-100 gap-2.5" :class="words.length && 'mt-3'" @submit.prevent="add">
      <UInput v-model="added" :aria-label="`Another ${what}`" :placeholder="isFull ? `${max} are the most` : `Another ${what}`" :maxlength="maxLength" class="flex-1" :disabled="isFull" @blur="add" />
      <UButton type="submit" color="neutral" variant="outline" :disabled="isFull">Add</UButton>
    </form>
  </div>
</template>
