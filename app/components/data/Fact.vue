<script setup lang="ts">
import type { FactAnswer } from '~/composables/useFacts'
import type { NewFact, Place } from '~/types'

/**
 * One fact. A click opens its fields in the same place. Without `fact`, it is a new one for `place`.
 *
 * `done` is no event: a deleted fact, or one with another place, isn't on the page any more when its
 * answer comes, and then Vue drops an event.
 */
const { fact = undefined, place, save, remove = undefined, done } = defineProps<{
  fact?: NewFact
  place: Place
  places: Place[]
  save: (fact: NewFact) => Promise<FactAnswer>
  remove?: () => Promise<FactAnswer>
  done: (id?: string) => unknown
}>()
const emit = defineEmits<{ forget: [] }>()
const draft = ref<NewFact>()
const busy = ref(false)
const answer = ref<FactAnswer>()
const box = useTemplateRef('box')
const button = useTemplateRef<HTMLElement | { $el: HTMLElement }>('button')
const length = computed(() => draft.value?.text.trim().length ?? 0) // the API drops the spaces around it too

// What you have pressed is gone then. So the focus goes on in the same place.
async function open() {
  draft.value = { text: fact?.text ?? '', place }
  await nextTick()
  box.value?.querySelector('textarea')?.focus()
}
async function cancel() {
  if (answer.value?.isGone) return emit('forget')
  draft.value = answer.value = undefined
  await nextTick()
  const pressed = button.value && '$el' in button.value ? button.value.$el : button.value // UButton is a component
  pressed?.focus()
}

/** If it fails, your text stays in its field. */
async function during(work: () => Promise<FactAnswer>) {
  if (busy.value) return
  busy.value = true
  const { id, problem } = answer.value = await work()
  busy.value = false
  if (problem) return
  draft.value = answer.value = undefined
  done(id)
}
</script>

<template>
  <div v-if="draft" ref="box" class="relative z-1 bg-paper px-4.5 py-4 outline-2 outline-primary">
    <DataFactFields v-model:text="draft.text" v-model:place="draft.place" :places="places" :locked="busy" label="A fact about you" />
    <p v-if="length > MAX_FACT" role="status" class="mt-2 font-bold">{{ length }} characters, and {{ MAX_FACT }} are the most.</p>
    <p v-if="answer?.problem" role="alert" class="mt-2 font-bold">{{ answer.problem }}</p>
    <div class="mt-3 flex flex-wrap items-center gap-2.5">
      <UButton v-if="!answer?.isGone" size="lg" :disabled="!length || length > MAX_FACT" :loading="busy" @click="during(() => save(draft!))">Save</UButton>
      <UButton size="lg" color="neutral" variant="outline" :disabled="busy" @click="cancel">{{ answer?.isGone ? 'Close' : 'Cancel' }}</UButton>
      <ReviewDelete v-if="remove && !answer?.isGone" class="-my-4 ml-auto" @remove="during(remove)">Delete</ReviewDelete>
    </div>
  </div>
  <button v-else-if="fact" ref="button" type="button" class="block w-full cursor-pointer bg-paper px-4.5 py-3.5 text-left font-letter text-[17px]/[1.5] wrap-anywhere whitespace-pre-line text-letter hover:bg-paper-near" @click="open"><span class="sr-only">Change: </span><span lang="de">{{ fact.text }}</span></button>
  <UButton v-else ref="button" size="lg" color="neutral" variant="outline" @click="open"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true" class="size-4.5"><path d="M12 5v14M5 12h14" /></svg><slot /></UButton>
</template>
