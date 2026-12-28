<script setup lang="ts">
/** The title of the card in a narrow column, and one line about it. */
defineProps<{ title: string, note: string }>()
</script>

<template>
  <div>
    <h3 lang="de" class="job-title line-clamp-3 text-[17px]/[1.22] font-bold">{{ title }}</h3>
    <p class="mt-0.5 line-clamp-2 text-[15px] text-soft">{{ note }}</p>
  </div>
</template>
