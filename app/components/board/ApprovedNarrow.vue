<script setup lang="ts">
const { cards, card } = useFrontLetter('approved')
const gone = ref('') // the letter whose PDF somebody has deleted
</script>

<template>
  <template v-if="card">
    <SheetSmall look="letter" label="The approved letter" :more="cards.length > 1">
      <!-- The page of the PDF, so it has your signature. The API draws it only when it is asked. -->
      <template #picture>
        <p v-if="gone === card.id" class="p-4 text-[15px] text-soft">The PDF of this letter is gone.</p>
        <img v-else :key="card.id" :src="`/api/letters/${card.id}/pages/1`" alt="" class="w-full" @error="gone = card.id">
      </template>
      <template #mark><PencilTick class="absolute top-7 right-3.5 w-8.5" /></template>
    </SheetSmall>
    <BoardSmallTitle :title="card.title" :note="card.employer" class="mt-3.5" />
    <BoardOpenPdf :run-id="card.id" size="lg" class="mt-3 w-full" />
  </template>
</template>
