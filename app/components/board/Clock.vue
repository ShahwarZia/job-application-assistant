<script setup lang="ts">
import { useNow } from '@vueuse/core'
import type { LetterState } from '~/types'

/** How long a letter is written already, and what happens with it now. */
const { state, short } = defineProps<{ state: LetterState, short?: boolean }>()
const now = useNow({ interval: 1000 })
const text = computed(() => stepText(state)[short ? 'short' : 'long'])
</script>

<template>
  <div class="flex" :class="short ? 'flex-col gap-0.5' : 'min-h-13.5 items-center gap-4'">
    <span v-if="state.kind === 'writing'" class="font-display leading-[0.9] font-extrabold" :class="short ? 'text-[60px]' : 'text-[62px]'">{{ clock(state.since, now.getTime()) }}</span>
    <!-- Only the step, or a screen reader would say the time each second. -->
    <span role="status" class="whitespace-pre-line text-ink" :class="short ? 'text-[15px]/[1.3]' : ''">{{ text }}</span>
  </div>
</template>
