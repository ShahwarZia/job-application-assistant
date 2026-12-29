<script setup lang="ts">
import { useNow } from '@vueuse/core'
import type { LetterState } from '~/types'

/**
 * How long a letter is written already, and what happens with it now. `narrow` is for a narrow
 * column, and `row` for a list.
 */
const { state, look = 'wide' } = defineProps<{ state: LetterState, look?: keyof typeof LOOKS }>()
const LOOKS = {
  wide: { box: 'min-h-13.5 items-center gap-4', time: 'text-[62px]', step: '' },
  narrow: { box: 'flex-col gap-0.5', time: 'text-[60px]', step: 'text-[15px]/[1.3]' },
  row: { box: 'items-center gap-4', time: 'text-[42px]', step: 'text-[15px]/[1.3]' },
}
const now = useNow({ interval: 1000 })
const text = computed(() => stepText(state)[look === 'wide' ? 'long' : 'short'])
</script>

<template>
  <div class="flex" :class="LOOKS[look].box">
    <span v-if="state.kind === 'writing'" class="font-display leading-[0.9] font-extrabold" :class="LOOKS[look].time">{{ clock(state.since, now.getTime()) }}</span>
    <!-- Only the step, or a screen reader would say the time each second. -->
    <span role="status" class="whitespace-pre-line text-ink" :class="LOOKS[look].step">{{ text }}</span>
  </div>
</template>
