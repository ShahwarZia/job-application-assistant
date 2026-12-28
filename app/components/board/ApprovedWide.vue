<script setup lang="ts">
const { cards } = useFrontLetter('approved')
</script>

<template>
  <BoardCardStack step="approved" :cards="cards">
    <template #front="{ card }">
      <BoardFrontCard :title="card.title">
        <template #note>
          {{ card.employer }}
          <p v-if="card.letter.job"><AdLink :link="card.letter.job.link">Apply on arbeitsagentur.de</AdLink></p>
        </template>
        <template #actions><BoardOpenPdf :run-id="card.id" class="flex-1" /></template>
        <PencilTick class="absolute top-4 right-4.5 w-17.5 desk:w-21" />
        <BoardLetter :letter="card.letter" class="text-[12.5px]" />
      </BoardFrontCard>
    </template>
  </BoardCardStack>
</template>
