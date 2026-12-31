<script setup lang="ts">
import type { Place } from '~/types'

/** What the AI has written from your answers. You compare each sentence with your own words. */
const { answers } = defineProps<{ answers: string[], places: Place[], locked: boolean }>()
const sentences = defineModel<MySentence[]>({ required: true })
const said = (sentence: MySentence) => sentence.questions.map(number => answers[number - 1]?.trim()).filter(Boolean)
const length = (sentence: MySentence) => sentence.text.trim().length
</script>

<template>
  <ul aria-label="Sentences" class="flex flex-col gap-3">
    <li v-for="(sentence, i) in sentences" :key="sentence.first" class="grid gap-x-6 gap-y-3 px-4 py-4 desk:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] desk:px-5.5" :class="sentence.taken ? 'bg-paper' : 'bg-paper/45'">
      <div class="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-2">
        <label class="grid size-9 cursor-pointer place-items-center self-start rounded-sm has-focus-visible:outline-2 has-focus-visible:outline-primary">
          <input v-model="sentence.taken" type="checkbox" :disabled="locked" :aria-label="`Sentence ${i + 1} is true`" class="peer sr-only">
          <span class="grid size-6 place-items-center rounded-sm ring-2 ring-line ring-inset peer-checked:ring-0"><PencilTick v-if="sentence.taken" class="size-7" /></span>
        </label>
        <DataFactFields v-model:text="sentence.text" v-model:place="sentence.place" :places="places" :words="marksOf(sentence).map(mark => mark.words).filter(Boolean)" :locked="locked" :label="`Sentence ${i + 1}`" class="pt-1" />
      </div>
      <div class="text-[15px]/[1.45] max-desk:pl-11">
        <ReviewNote v-for="mark in marksOf(sentence)" :key="mark.words + mark.reason" mark="wave" class="mb-2.5 max-desk:-ml-1.5 desk:-ml-9"><p class="font-bold first-letter:uppercase">{{ mark.reason }}.<template v-if="mark.words"> Is it true?</template></p></ReviewNote>
        <p v-if="length(sentence) > MAX_FACT" role="status" class="mb-2.5 font-bold">{{ length(sentence) }} characters, and {{ MAX_FACT }} are the most.</p>
        <p class="text-soft">{{ said(sentence).length ? 'You have said:' : 'From your CV' }}</p>
        <p v-for="(answer, at) in said(sentence)" :key="at" class="mt-0.5 wrap-anywhere whitespace-pre-line">{{ answer }}</p>
      </div>
    </li>
  </ul>
</template>
