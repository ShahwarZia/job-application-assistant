<script setup lang="ts">
/**
 * A page of the finished letter as a picture. A click makes it bigger. With another `version`
 * it loads again, and the old picture stays until then, or the page would flash each time.
 * Only while it is `shown`, because the API draws each picture anew.
 */
const { runId, number, version, shown } = defineProps<{ runId: string, number: number, version: string, shown: boolean }>()
const { loadPage } = useLetters()
const url = ref('')
const problem = ref('')
let newest = 0
let loaded = '' // the version of the picture

async function load() {
  const mine = ++newest
  loaded = version
  const picture = await loadPage(runId, number)
  if (mine !== newest) return URL.revokeObjectURL(picture.url) // the letter has changed again meanwhile
  URL.revokeObjectURL(url.value)
  url.value = picture.url
  problem.value = picture.problem
}
watch(() => [version, shown], () => { if (shown && version !== loaded) load() }, { immediate: true })
onBeforeUnmount(() => { newest++; URL.revokeObjectURL(url.value) })
</script>

<template>
  <div v-if="problem" class="bg-paper p-6">
    <p>{{ problem }}</p>
    <button type="button" class="mt-2 cursor-pointer font-bold text-primary underline" @click="load">Try again</button>
  </div>
  <div v-else-if="!url" class="aspect-[595/842] bg-paper" />
  <UModal v-else :title="`Page ${number}`" :ui="{ overlay: 'bg-ink/55', content: 'max-h-[96dvh] w-auto max-w-[min(900px,96vw)] divide-y-0 overflow-y-auto rounded-none bg-paper' }">
    <button type="button" class="block w-full cursor-zoom-in bg-paper" :aria-label="`Page ${number}, make it bigger`">
      <img :src="url" alt="" class="block aspect-[595/842] w-full">
    </button>
    <template #content="{ close }">
      <button type="button" class="block w-[900px] max-w-full cursor-zoom-out" aria-label="Make it small again" @click="close">
        <img :src="url" :alt="`Page ${number} of the finished letter`" class="block w-full">
      </button>
    </template>
  </UModal>
</template>
