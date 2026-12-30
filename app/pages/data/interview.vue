<script setup lang="ts">
/** The interview: you answer in your own words, the AI makes sentences of them, and you decide which ones are true. */
definePageMeta({ hasNoBar: true })
const { setup } = useSetup()
const { interview, topics, answers, mine, read, working, problems, load, save, type, prepare, write, approve, skip, keepSaved } = useInterview()
const { facts, career, places, load: loadFacts } = useFacts()
const toast = useToast()
const failed = ref('')
async function loadAll() {
  [failed.value] = await Promise.all([load(), loadFacts()])
  save() // what could not be saved when you left this page
}
watch(() => Boolean(setup.value), (ready) => { if (ready) loadAll() }, { immediate: true })
keepSaved()

const route = useRoute()
const router = useRouter()
const topic = computed(() => topics.value.find(one => one.id === route.query.topic) ?? nextTopic(topics.value))
const id = computed(() => topic.value?.id ?? '')
const open = (next?: string) => router.push({ query: next ? { topic: next } : {} })
// Always in the URL, or the topic would jump to the next one as soon as it isn't open any more.
watch(id, (now) => { if (now && route.query.topic !== now) router.replace({ query: { topic: now } }) }, { immediate: true })

const again = ref('') // the topic whose answers you look at again, although it has sentences
const step = computed(() => topic.value?.state !== 'open' ? 'closed' : topic.value.sentences.length && again.value !== id.value ? 'check' : 'answer')

const title = useTemplateRef('title')
const box = useTemplateRef('box')
// What you have pressed is gone. So the keyboard and a screen reader go on at the title.
watch([id, step], async ([now], [before]) => {
  save()
  if (now !== before) again.value = ''
  await nextTick()
  box.value?.scrollTo(0, 0)
  window.scrollTo(0, 0)
  if (before) title.value?.focus({ preventScroll: true })
})

const left = computed(() => topics.value.filter(one => one.state === 'open').length)
const busy = computed(() => working.value.includes(id.value))
const preparing = computed(() => working.value.includes('questions'))

const typed = computed(() => answers.value[id.value] ?? [])
const sentences = computed(() => mine.value[id.value] ?? [])
const chosen = computed(() => toFacts(sentences.value))
const isTooLong = computed(() => chosen.value.some(({ text }) => text.length > MAX_FACT))
const isNew = computed(() => Boolean(topic.value && hasNewAnswer(topic.value, typed.value, read.value[id.value])))
/** The AI has read these answers and has found no fact in them. */
const hasNoFact = computed(() => step.value === 'answer' && !topic.value?.sentences.length && Boolean(read.value[id.value]) && !isNew.value)
const saveText = computed(() => chosen.value.length ? `Save ${chosen.value.length} ${chosen.value.length === 1 ? 'fact' : 'facts'}` : 'Finish without a fact')

let hasLeft = false
onBeforeUnmount(() => { hasLeft = true })
/** After a topic comes the next one, but only if you are still there. */
function goOn(from: string) { if (!hasLeft && id.value === from) open(nextTopic(topics.value, from)?.id) }

async function writeIt() {
  const now = id.value
  if (await write(now) && again.value === now) again.value = ''
}
async function finish() {
  const [now, count] = [id.value, chosen.value.length]
  if (!await approve(now)) return
  toast.add({ title: count ? `${count} ${count === 1 ? 'fact' : 'facts'} saved` : 'Done, without a new fact' })
  goOn(now)
}
async function skipIt() {
  const now = id.value
  if (await skip(now, true)) goOn(now)
}
const H1 = 'font-display text-[44px]/[0.94] font-extrabold tracking-[-0.01em] outline-none desk:text-[56px]/[0.92]'
</script>

<template>
  <StartingPage v-if="!setup || (!interview && !failed)" />
  <PageBody v-else-if="!topics.length">
    <PageTitle class="-ml-0.5">Interview</PageTitle>
    <p class="mt-6.5 max-w-140 text-lg">The AI asks you about your jobs, your projects and the times in between. You answer in your own words, in any language, and skip what you like. Then it writes German sentences from your answers, and you decide which ones are true. Only these can stand in your letters.</p>
    <p v-if="interview && !career && setup.profile === 'ok'" class="mt-5 max-w-140 text-lg font-bold">The app has no jobs and projects from your CV yet. Read it again, and choose them.</p>
    <p v-if="failed || problems.questions" role="alert" class="mt-5 font-bold">{{ failed || problems.questions }}</p>
    <div class="mt-7 flex flex-wrap gap-2.5">
      <UButton v-if="!interview" @click="loadAll">Try again</UButton>
      <!-- The questions come from what your CV says about your jobs. -->
      <UButton v-else-if="setup.profile === 'missing' || !career" to="/data/cv">First your CV</UButton>
      <UButton v-else :loading="preparing" @click="prepare">{{ preparing ? 'The AI reads your career ...' : 'Prepare my questions' }}</UButton>
      <UButton to="/data" color="neutral" variant="outline">My data</UButton>
    </div>
  </PageBody>
  <div v-else class="flex flex-1 flex-col bg-found desk:grid desk:h-dvh desk:flex-none desk:grid-cols-[minmax(0,1fr)_clamp(20rem,28%,26rem)] desk:grid-rows-[minmax(0,1fr)_auto]">
    <section ref="box" class="flex-1 px-4 pt-1.5 pb-8 desk:col-start-1 desk:row-start-1 desk:overflow-y-auto desk:px-5.5 desk:pt-4.5">
      <NuxtLink to="/data" class="mb-3.5 flex min-h-11 w-fit items-center gap-1.5 text-soft hover:text-primary"><PencilChevron back />My data</NuxtLink>
      <!-- The key: another topic closes the list. -->
      <details :key="id" class="mb-5 bg-writing px-4 py-3 desk:hidden">
        <summary class="cursor-pointer">{{ topic ? `Topic ${topics.indexOf(topic) + 1} of ${topics.length}` : 'All topics' }}</summary>
        <DataTopics :topics="topics" :open="id" :working="working" :preparing="preparing" :problem="problems.questions" class="mt-2" @open="open" @prepare="prepare" />
      </details>
      <template v-if="topic">
        <h1 ref="title" tabindex="-1" :lang="topic.kind === 'station' ? 'de' : undefined" class="job-title" :class="H1">{{ topicTitle(topic).title }}</h1>
        <p class="mt-1.5 text-soft">{{ topicTitle(topic).note }}</p>
        <div class="mt-7 max-w-240">
          <template v-if="step === 'answer'">
            <p v-if="sentences.length" class="mb-6 max-w-160">If you change an answer, its sentences are deleted.</p>
            <DataAnswers v-if="answers[id]" :key="id" v-model="answers[id]!" :topic="topic" @type="type" @leave="save" />
            <p v-if="hasNoFact" role="status" class="mt-6 font-bold">The AI has found no new fact in your answers. Tell a bit more, or finish this topic without one.</p>
          </template>
          <template v-else-if="step === 'check'">
            <p class="mb-4 max-w-160">Only sentences with a tick become facts for your letters. Change them until they say what you mean.</p>
            <DataSentences v-if="mine[id]" v-model="mine[id]!" :answers="typed" :places="places" :locked="busy" :class="busy && 'opacity-55'" />
            <button type="button" class="mt-2 min-h-11 cursor-pointer text-soft underline underline-offset-4 hover:text-primary" @click="again = id">Change my answers</button>
            <DataAnswers v-if="answers[id] && topic.questions.some(question => question.follow_up)" :key="id" v-model="answers[id]!" :topic="topic" only-more class="mt-6" @type="type" @leave="save" />
          </template>
          <template v-else>
            <p v-if="topic.state === 'done'" class="text-lg">This topic is done. What it has given stands under <NuxtLink to="/data/facts" class="font-bold underline underline-offset-4 hover:text-primary">My facts</NuxtLink>.</p>
            <p v-else class="text-lg">You have skipped this topic.{{ topic.questions.some(question => question.answer) ? ' Your answers are still here.' : '' }}</p>
            <ul class="mt-5 flex list-disc flex-col gap-1.5 pl-5 text-soft"><li v-for="question in topic.questions" :key="question.text">{{ question.text }}</li></ul>
          </template>
        </div>
      </template>
      <template v-else>
        <h1 ref="title" tabindex="-1" :class="H1">That's all</h1>
        <!-- Without a fact, Home would only send you back to this page. -->
        <template v-if="facts && !facts.length">
          <p class="mt-5 max-w-140 text-lg">You have no fact yet, and without one the app can't write a letter. Bring a topic back from the list, or write a fact yourself.</p>
          <UButton to="/data/facts" class="mt-7">Write a fact</UButton>
        </template>
        <template v-else>
          <p class="mt-5 max-w-140 text-lg"><template v-if="facts">You have {{ facts.length }} {{ facts.length === 1 ? 'fact' : 'facts' }} for your letters. </template>After a new CV, there can be new questions.</p>
          <div class="mt-7 flex flex-wrap gap-2.5"><UButton to="/">See the jobs</UButton><UButton to="/data/facts" color="neutral" variant="outline">My facts</UButton></div>
        </template>
      </template>
    </section>
    <aside class="bg-writing px-4 pt-3 pb-6 max-desk:hidden desk:col-start-2 desk:row-start-1 desk:overflow-y-auto desk:px-6.5 desk:pt-12">
      <h2 class="mb-3 font-display text-[36px]/none font-extrabold">{{ left ? `${left} ${left === 1 ? 'topic' : 'topics'} left` : 'All topics' }}</h2>
      <DataTopics :topics="topics" :open="id" :working="working" :preparing="preparing" :problem="problems.questions" @open="open" @prepare="prepare" />
    </aside>
    <div v-if="topic" class="sticky bottom-0 z-10 flex flex-wrap items-center gap-2.5 bg-writing px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] desk:static desk:col-span-2 desk:row-start-2 desk:bg-you desk:px-5.5 desk:py-4.25 [&>button]:max-desk:flex-1 [&>button]:max-desk:px-3">
      <p v-if="problems[id]" role="alert" class="w-full font-bold">{{ problems[id] }}</p>
      <UButton v-if="step === 'closed'" :loading="busy" @click="skip(id, false)">{{ topic.state === 'done' ? 'Answer it again' : 'Bring it back' }}</UButton>
      <template v-else>
        <!-- All other changes of a sentence are only here, so the page says before the click that they go. -->
        <p v-if="(step === 'answer' || isNew) && sentences.some(isChanged)" class="w-full">You have changed the sentences. If the AI writes them again, your changes are gone.</p>
        <template v-if="step === 'answer' || isNew">
          <UButton :disabled="!typed.some(answer => answer.trim())" :loading="busy" @click="writeIt">{{ busy ? 'The AI writes ...' : !sentences.length ? 'Make sentences' : isNew ? 'Write them again with my new answer' : 'Write them again' }}</UButton>
          <UButton v-if="step === 'check'" color="neutral" variant="outline" :disabled="busy || isTooLong" @click="finish">{{ saveText }}{{ chosen.length ? ' without it' : '' }}</UButton>
          <UButton v-else-if="hasNoFact" color="neutral" variant="outline" :disabled="busy" @click="finish">Finish without a fact</UButton>
          <UButton v-else-if="sentences.length" color="neutral" variant="outline" @click="again = ''">Back to the sentences</UButton>
          <UButton v-else color="neutral" variant="outline" :disabled="busy" @click="skipIt">Skip this topic</UButton>
        </template>
        <!-- Without a fact it is never green, because your answers are deleted after it. -->
        <UButton v-else :color="chosen.length ? 'primary' : 'neutral'" :variant="chosen.length ? 'solid' : 'outline'" :disabled="isTooLong" :loading="busy" @click="finish">{{ saveText }}</UButton>
        <p v-if="step === 'answer'" class="text-[15px] text-soft desk:ml-auto">The AI gets your answers, but not your contact details.</p>
      </template>
    </div>
  </div>
</template>
