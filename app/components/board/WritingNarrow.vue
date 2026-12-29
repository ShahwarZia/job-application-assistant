<script setup lang="ts">
const { cards, card } = useFrontLetter('writing')
</script>

<template>
  <template v-if="card">
    <BoardSmallTitle :title="card.title" :note="card.employer" />
    <BoardClock :state="card.letter.state" look="narrow" class="mt-auto pt-6" />
    <p v-if="cards.length > 1" class="text-[15px] text-soft">{{ cards.length - 1 }} more{{ card.letter.state.kind === 'writing' ? ' after it' : '' }}</p>
    <!-- The page grows out of the bottom edge, because it isn't finished. -->
    <div class="mt-3.5 -mb-5 h-49 flex-none overflow-hidden">
      <SheetSmall look="letter" label="The letter so far"><BoardLetter :letter="card.letter" address /></SheetSmall>
    </div>
  </template>
</template>
