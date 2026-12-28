<script setup lang="ts">
import type { LetterSummary } from '~/types'

/** The text of a letter. It is loaded when it is shown, and again if the letter has changed. */
const { letter, address = false } = defineProps<{ letter: LetterSummary, address?: boolean }>()
const { texts, loadLetter } = useLetters()
const text = computed(() => texts.value[letter.run_id])
const failed = ref(false)

async function load() {
  failed.value = false
  if (text.value && text.value.changed_at === letter.changed_at) return
  failed.value = !(await loadLetter(letter.run_id)).letter
}
watch(() => [letter.run_id, letter.changed_at], load, { immediate: true })
</script>

<template>
  <SheetLetterText v-if="text" :letter="text" :address="address" />
  <p v-else-if="failed" class="text-base">The letter could not be loaded. <button type="button" class="cursor-pointer font-bold text-primary underline" @click="load">Try again</button></p>
</template>
