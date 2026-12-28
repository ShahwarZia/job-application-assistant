<script setup lang="ts">
const { cards, card } = useFrontLetter('you')
const { tryAgain } = useLetterButtons()
const stopped = computed(() => card.value ? whyItStopped(card.value.letter.state) : '')
</script>

<template>
  <template v-if="card">
    <SheetSmall look="letter" :label="stopped ? 'The letter so far' : 'The letter to review'" :more="cards.length > 1">
      <BoardLetter :letter="card.letter" address />
      <template #mark><PencilQuestion v-if="!stopped" class="absolute top-3.5 right-3.5 w-8" /></template>
    </SheetSmall>
    <BoardSmallTitle :title="card.title" :note="stopped || card.employer" class="mt-3.5" />
    <UButton v-if="stopped" size="lg" class="mt-3 w-full" loading-auto @click="tryAgain(card.id)">Try again</UButton>
    <UButton v-else size="lg" class="mt-3 w-full" :to="`/letters/${card.id}`">Review letter</UButton>
  </template>
</template>
