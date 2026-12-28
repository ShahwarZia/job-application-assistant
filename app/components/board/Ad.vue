<script setup lang="ts">
/** The text of an ad. It is loaded when it is shown for the first time. */
const { jobRef } = defineProps<{ jobRef: string }>()
const { ads, loadAd } = useFoundJobs()
watch(() => jobRef, loadAd, { immediate: true })
const ad = computed(() => ads.value[jobRef])
</script>

<template>
  <p v-if="!ad || ad === 'loading'" class="text-soft">Loading the ad ...</p>
  <p v-else-if="ad === 'gone'">This ad is gone from the job board.</p>
  <p v-else-if="ad === 'failed'">The job board gave no answer. <button type="button" class="cursor-pointer font-bold text-primary underline" @click="loadAd(jobRef)">Try again</button></p>
  <SheetAdText v-else :ad="ad" />
</template>
