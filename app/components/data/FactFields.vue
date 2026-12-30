<script setup lang="ts">
import type { Place } from '~/types'

/** A fact that you can change: its text, and where it belongs. */
const { places, words = [], label } = defineProps<{ places: Place[], words?: string[], label: string, locked?: boolean }>()
const text = defineModel<string>('text', { required: true })
const place = defineModel<Place>('place', { required: true })
const all = computed(() => eachOnce([...places, place.value]))
const chosen = computed({
  get: () => placeKey(place.value),
  set: (key) => { place.value = all.value.find(one => placeKey(one) === key)! },
})
</script>

<template>
  <div>
    <div class="-mx-2 rounded-sm px-2 font-letter text-[17px]/[1.5] text-letter focus-within:bg-paper-typing not-focus-within:hover:bg-paper-near">
      <ReviewTextField v-model="text" :label="label" :words="words" :locked="locked" />
    </div>
    <USelect
      v-model="chosen" :items="all.map(one => ({ value: placeKey(one), label: placeLabel(one) }))" :disabled="locked" aria-label="Where it belongs"
      size="sm" class="mt-1.5 -ml-2 min-h-9 max-w-full bg-transparent pr-8 pl-2 text-[15px] text-soft md:text-[15px]"
    />
  </div>
</template>
