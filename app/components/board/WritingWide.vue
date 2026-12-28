<script setup lang="ts">
const { cards } = useFrontLetter('writing')
</script>

<template>
  <BoardCardStack step="writing" :cards="cards">
    <template #front="{ card }">
      <BoardFrontCard :title="card.title">
        <template #note>{{ card.employer }}</template>
        <template #actions><BoardClock :state="card.letter.state" /></template>
        <BoardLetter :letter="card.letter" class="text-[12.5px]" />
      </BoardFrontCard>
    </template>
  </BoardCardStack>
</template>
