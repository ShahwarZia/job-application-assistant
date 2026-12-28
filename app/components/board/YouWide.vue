<script setup lang="ts">
const { cards } = useFrontLetter('you')
const { texts } = useLetters()
const { tryAgain } = useLetterButtons()

const isReview = (card: LetterCard) => card.letter.state.kind === 'review'
function note(card: LetterCard) {
  const letter = texts.value[card.id]
  return isReview(card) && letter ? `${card.employer}, ${countProblems(letter)}` : card.employer
}
</script>

<template>
  <BoardCardStack step="you" :cards="cards">
    <template #strip="{ card, choose }">
      <BoardStrip v-if="isReview(card)" :title="card.title" @click="choose" />
      <BoardStrip v-else :title="card.title" :note="whyItStopped(card.letter.state)" @click="choose">
        <UButton size="lg" color="neutral" variant="outline" class="min-h-11 flex-none text-[15px]" loading-auto @click="tryAgain(card.id)">Try again</UButton>
      </BoardStrip>
    </template>
    <template #front="{ card }">
      <BoardFrontCard :title="card.title">
        <template #note>
          {{ note(card) }}
          <p v-if="!isReview(card)">{{ whyInDetail(card.letter.state) }}</p>
        </template>
        <template #actions>
          <UButton v-if="isReview(card)" class="flex-1" :to="`/letters/${card.id}`">Review letter</UButton>
          <UButton v-else class="flex-1" loading-auto @click="tryAgain(card.id)">Try again</UButton>
        </template>
        <PencilQuestion v-if="isReview(card)" class="absolute top-5 right-6 w-10 desk:w-11.5" />
        <BoardLetter :letter="card.letter" class="text-[12.5px]" />
      </BoardFrontCard>
    </template>
  </BoardCardStack>
</template>
