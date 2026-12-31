<script setup lang="ts">
import type { Station } from '~/types'

/**
 * What the AI has found in your CV. A tick means that it is in your data afterwards. `unchanged`
 * are your saved jobs without a change, and `terms` is how many job titles you have afterwards.
 */
const { choices, unchanged, terms } = defineProps<{ choices: Choice[], unchanged: Station[], terms: number }>()

const TITLES: Record<ListName, string> = {
  search_terms: 'Job titles to search for', skills: 'Skills', stations: 'For the interview',
  roles: 'Jobs', education: 'Degrees', languages: 'Languages',
}
const SHORT: ListName[] = ['search_terms', 'skills'] // one word each, so they stand next to each other
const groups = computed(() => LISTS.map((list) => {
  const mine = choices.filter(choice => choice.list === list)
  const parts = [mine.filter(choice => !choice.isGone), mine.filter(choice => choice.isGone)].filter(part => part.length)
  const known = list === 'stations' ? [...new Set(unchanged.map(stationName))].join(', ') : ''
  const note = !parts.length ? '' : list === 'stations' ? 'The interview asks you about these. Your answers become the facts for your letters.' : list === 'search_terms' ? searchNote(terms) : ''
  return { list, parts, note, known, isShort: SHORT.includes(list) }
}).filter(({ parts, known }) => parts.length || known))
</script>

<template>
  <div class="flex flex-col gap-9">
    <section v-for="{ list, parts, note, known, isShort } in groups" :key="list" :aria-label="TITLES[list]">
      <h2 class="font-display text-[30px]/none font-extrabold desk:text-[36px]/none">{{ TITLES[list] }}</h2>
      <p v-if="note" class="mt-3 text-soft">{{ note }}</p>
      <p v-if="known" class="mt-3 wrap-anywhere">Already in your data and not changed: <span lang="de">{{ known }}</span>.</p>
      <template v-for="part in parts" :key="Boolean(part[0]?.isGone)">
        <p v-if="part[0]?.isGone" class="mt-5">Not in your new CV. Keep it?</p>
        <ul class="mt-3.5" :class="isShort ? 'flex flex-wrap gap-2' : 'flex flex-col gap-px'">
          <li v-for="(choice, i) in part" :key="i">
            <!-- relative: otherwise the invisible checkboxes make the whole page longer. -->
            <label
              class="relative flex cursor-pointer gap-3 has-focus-visible:outline-2 has-focus-visible:outline-primary"
              :class="[isShort ? 'min-h-11 items-center rounded-md py-1.5 pr-3.5 pl-3' : 'px-4.5 py-3.5', choice.taken ? 'bg-paper' : 'bg-paper/45 text-soft']"
            >
              <input v-model="choice.taken" type="checkbox" class="peer sr-only">
              <span class="grid size-5.5 flex-none place-items-center rounded-sm ring-2 ring-line ring-inset peer-checked:ring-0"><PencilTick v-if="choice.taken" class="size-6" /></span>
              <span class="min-w-0 wrap-anywhere" lang="de">
                <strong :class="isShort && 'font-normal'">{{ entryText(choice.entry).title }}</strong>
                <span v-if="entryText(choice.entry).note" class="text-soft">, {{ entryText(choice.entry).note }}</span>
                <span v-for="line in linesOf(choice.entry)" :key="line" class="mt-1 block text-[15px] text-soft">{{ line }}</span>
                <template v-if="choice.old">
                  <span class="block text-soft"><span lang="en">instead of:</span> {{ entryText(choice.old).note || entryText(choice.old).title }}</span>
                  <span v-if="lostLines(choice).length" lang="en" class="mt-1 block text-soft">no longer there:</span>
                  <span v-for="line in lostLines(choice)" :key="line" class="mt-1 block text-[15px] text-soft">{{ line }}</span>
                </template>
              </span>
            </label>
          </li>
        </ul>
      </template>
    </section>
  </div>
</template>
