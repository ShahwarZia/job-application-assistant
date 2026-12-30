<script setup lang="ts">
import type { Topic } from '~/types'

/** The questions of a topic, or only those that the AI has asked back. Each field grows with your answer. No spell check, because you answer in any language. */
const { topic, onlyMore } = defineProps<{ topic: Topic, onlyMore?: boolean }>()
defineEmits<{ type: [], leave: [] }>()
const answers = defineModel<string[]>({ required: true })
const shown = computed(() => topic.questions.map((question, i) => ({ ...question, i })).filter(question => !onlyMore || question.follow_up))
</script>

<template>
  <div class="flex flex-col gap-7">
    <div v-for="{ text, i, follow_up: isMore } in shown" :key="text">
      <label :for="`answer-${i}`" class="mb-2.5 block text-lg/snug font-bold wrap-anywhere"><span v-if="isMore" class="font-normal text-soft">One more question: </span>{{ text }}</label>
      <!-- The limit of the API. -->
      <UTextarea
        :id="`answer-${i}`" v-model="answers[i]" :rows="3" autoresize :maxlength="2000" spellcheck="false" variant="none" size="xl" class="w-full"
        :ui="{ base: 'rounded-lg bg-paper px-4.5 py-3.5 text-base/[1.5] focus-visible:outline-2 focus-visible:outline-primary' }" @update:model-value="$emit('type')" @blur="$emit('leave')"
      />
    </div>
  </div>
</template>
