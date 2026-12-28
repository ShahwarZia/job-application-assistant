<script setup lang="ts">
/** Your skills that are in an ad. They keep the order of your profile, so you decide which come first. */
const { skills } = defineProps<{ skills: string[] }>()

const MAX = 10
const all = ref(false)
const shown = computed(() => all.value ? skills : skills.slice(0, MAX))
const more = computed(() => skills.length - shown.value.length)
</script>

<template>
  <ul v-if="skills.length" aria-label="Your skills in this ad" class="flex flex-wrap gap-1.5 text-[14px]/[1.2]">
    <li v-for="skill in shown" :key="skill" class="rounded-sm bg-found px-2 py-1">{{ skill }}</li>
    <li v-if="more">
      <button type="button" class="cursor-pointer rounded-sm px-2 py-1 font-bold ring-1 ring-line ring-inset hover:text-primary" :aria-label="`Show ${more} more of your skills`" @click="all = true">+{{ more }}</button>
    </li>
  </ul>
</template>
