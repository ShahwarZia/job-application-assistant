<script setup lang="ts">
/** Your comment for the model, which then writes the letter again. `send` answers when it is through. */
const { send } = defineProps<{ send: (comment: string) => Promise<unknown> }>()
const comment = ref('')
const field = useTemplateRef('field')
const sending = ref(false)

async function submit() {
  const text = comment.value.trim()
  if (!text || sending.value) return
  sending.value = true
  await send(text)
  sending.value = false
  // Still here, so it was refused. The button has lost the focus, and the comment has to change.
  await nextTick()
  field.value?.focus()
}
</script>

<template>
  <form @submit.prevent="submit">
    <div class="flex items-end gap-2.5">
      <textarea
        ref="field" v-model="comment" rows="1" aria-label="What should be different?" aria-describedby="what-the-ai-gets"
        placeholder="What should be different? For example: shorter"
        class="block max-h-40 min-h-13.5 min-w-0 flex-1 resize-none rounded-lg bg-paper px-4.5 py-3.75 text-base/[1.45] field-sizing-content placeholder:text-closed focus-visible:outline-2 focus-visible:outline-primary"
        @keydown.enter.exact.prevent="submit"
      />
      <UButton type="submit" color="neutral" variant="outline" :loading="sending" :disabled="!comment.trim()">Send back</UButton>
    </div>
    <p id="what-the-ai-gets" class="mt-2 text-[13px]/tight text-soft">The AI gets this letter with your changes, but not your contact details.</p>
  </form>
</template>
