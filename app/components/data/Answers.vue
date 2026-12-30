<script setup lang="ts">
import type { Topic } from '~/types'

/** The questions of a topic. Each field grows with your answer. No spell check, because you answer in any language. */
defineProps<{ topic: Topic }>()
defineEmits<{ type: [], leave: [] }>()
const answers = defineModel<string[]>({ required: true })
</script>

<template>
  <div class="flex flex-col gap-7">
    <div v-for="({ text, follow_up: isMore }, i) in topic.questions" :key="text">
      <label :for="`answer-${i}`" class="mb-2.5 block text-lg/snug font-bold wrap-anywhere"><span v-if="isMore" class="font-normal text-soft">One more question: </span>{{ text }}</label>
      <!-- The limit of the API. -->
      <UTextarea
        :id="`answer-${i}`" v-model="answers[i]" :rows="3" autoresize :maxlength="2000" spellcheck="false" variant="none" size="xl" class="w-full"
        :ui="{ base: 'rounded-lg bg-paper px-4.5 py-3.5 text-base/[1.5] focus-visible:outline-2 focus-visible:outline-primary' }" @update:model-value="$emit('type')" @blur="$emit('leave')"
      />
    </div>
  </div>
</template>
