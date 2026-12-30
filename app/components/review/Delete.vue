<script setup lang="ts">
/** Asks once, right there, because a deleted letter or fact can't come back. */
defineEmits<{ remove: [] }>()
const asks = ref(false)
const box = useTemplateRef('box')

// The button that you have pressed is gone then. The focus goes to the one that deletes nothing.
async function ask(now: boolean) {
  asks.value = now
  await nextTick()
  box.value?.querySelector<HTMLElement>('button:last-of-type')?.focus()
}
</script>

<template>
  <p ref="box" class="flex flex-wrap items-center gap-x-4 py-4 text-[15px] text-soft">
    <button v-if="!asks" type="button" class="min-h-11 cursor-pointer underline underline-offset-4 hover:text-primary" @click="ask(true)"><slot>Delete this letter</slot></button>
    <template v-else>
      Delete it for good?
      <button type="button" class="min-h-11 cursor-pointer font-bold text-ink underline underline-offset-4 hover:text-primary" @click="$emit('remove')">Delete</button>
      <button type="button" class="min-h-11 cursor-pointer font-bold text-ink underline underline-offset-4 hover:text-primary" @click="ask(false)">Keep it</button>
    </template>
  </p>
</template>
