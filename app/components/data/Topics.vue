<script setup lang="ts">
import type { Topic } from '~/types'

/** All topics of the interview, and how far you are with each. */
defineProps<{ topics: Topic[], open?: string, working: string[], preparing: boolean, problem?: string }>()
defineEmits<{ open: [id: string], prepare: [] }>()
function note(topic: Topic, isWorking: boolean) {
  if (topic.state === 'skipped') return 'skipped'
  if (topic.state === 'done') return ''
  return isWorking ? 'The AI writes ...' : topic.sentences.length ? 'please check' : ''
}
</script>

<template>
  <div>
    <ol aria-label="Topics" class="-ml-2 flex flex-col">
      <li v-for="(topic, i) in topics" :key="topic.id">
        <button type="button" :aria-current="topic.id === open || undefined" class="grid min-h-12 w-full cursor-pointer grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-2 py-1 text-left hover:text-primary" @click="$emit('open', topic.id!)">
          <span class="grid place-items-center font-display text-[26px]/none font-extrabold desk:text-[28px]/none">
            <PencilTick v-if="topic.state === 'done'" class="w-7.5" />
            <PencilCircle v-else-if="topic.id === open">{{ i + 1 }}</PencilCircle>
            <span v-else :class="topic.state === 'skipped' && 'text-closed'">{{ i + 1 }}</span>
          </span>
          <span class="min-w-0 wrap-anywhere">
            <span :class="topic.id === open && 'font-bold'">{{ topicTitle(topic).title }}</span><span v-if="topic.state === 'done'" class="sr-only"> (done)</span>
            <span v-if="note(topic, working.includes(topic.id!))" class="block text-[15px] text-soft">{{ note(topic, working.includes(topic.id!)) }}</span>
          </span>
        </button>
      </li>
    </ol>
    <button type="button" class="mt-4 min-h-11 cursor-pointer text-left text-soft underline underline-offset-4 hover:text-primary" :disabled="preparing" @click="$emit('prepare')">{{ preparing ? 'The AI reads your career ...' : 'New CV? Look for new questions' }}</button>
    <p v-if="problem" role="alert" class="font-bold">{{ problem }}</p>
  </div>
</template>
