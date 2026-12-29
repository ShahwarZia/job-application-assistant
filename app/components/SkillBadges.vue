<script setup lang="ts">
/**
 * Your skills that are in an ad. They keep the order of your profile, so you decide which come
 * first. `short` is for a list: one line, and the rest is only a number, because a click on the
 * row opens the ad with all of them.
 */
const { skills, short = false } = defineProps<{ skills: string[], short?: boolean }>()

const max = computed(() => short ? 4 : 10)
const all = ref(false)
const shown = computed(() => all.value ? skills : skills.slice(0, max.value))
const more = computed(() => skills.length - shown.value.length)
</script>

<template>
  <ul v-if="skills.length" aria-label="Your skills in this ad" class="flex gap-1.5 text-[14px]/[1.2]" :class="!short && 'flex-wrap'">
    <!-- In a list, long names get shorter, so the line never breaks. -->
    <li v-for="skill in shown" :key="skill" class="rounded-sm px-2 py-1" :class="short ? 'min-w-0 truncate bg-paper/60' : 'bg-found'">{{ skill }}</li>
    <li v-if="more && short" class="flex-none py-1 font-bold">+{{ more }}<span class="sr-only"> more</span></li>
    <li v-else-if="more">
      <button type="button" class="cursor-pointer rounded-sm px-2 py-1 font-bold ring-1 ring-line ring-inset hover:text-primary" :aria-label="`Show ${more} more of your skills`" @click="all = true">+{{ more }}</button>
    </li>
  </ul>
</template>
