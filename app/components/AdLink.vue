<script setup lang="ts">
/** The ad on the job board, in a new tab. There you apply. */
defineProps<{ link: string }>()
const { setup } = useSetup()
const toast = useToast()

function explain(event: MouseEvent) {
  if (!setup.value?.demo) return
  event.preventDefault()
  toast.add({ title: 'This ad is fictional', description: 'With your own jobs, the ad opens on arbeitsagentur.de.' })
}
</script>

<template>
  <a :href="link" target="_blank" rel="noopener noreferrer" class="underline underline-offset-4 hover:text-primary" @click="explain"><slot /></a>
</template>
