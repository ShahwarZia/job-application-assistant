<script setup lang="ts">
/** The interview: you answer in your own words, topic by topic. */
definePageMeta({ hasNoBar: true })
const { setup } = useSetup()
const { interview, topics, answers, working, problems, load, save, type, prepare, skip, keepSaved } = useInterview()
const { facts, career, load: loadFacts } = useFacts()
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

const title = useTemplateRef('title')
const box = useTemplateRef('box')
// What you have pressed is gone. So the keyboard and a screen reader go on at the title.
watch([id, () => topic.value?.state], async (_, [before]) => {
  save()
  await nextTick()
  box.value?.scrollTo(0, 0)
  window.scrollTo(0, 0)
  if (before) title.value?.focus({ preventScroll: true })
})

const left = computed(() => topics.value.filter(one => one.state === 'open').length)
const busy = computed(() => working.value.includes(id.value))
const preparing = computed(() => working.value.includes('questions'))
async function skipIt() {
  const now = id.value
  if (await skip(now, true) && id.value === now) open(nextTopic(topics.value, now)?.id) // you can be at another topic already
}
const H1 = 'font-display text-[44px]/[0.94] font-extrabold tracking-[-0.01em] outline-none desk:text-[56px]/[0.92]'
</script>

<template>
  <StartingPage v-if="!setup || (!interview && !failed)" />
  <PageBody v-else-if="!topics.length">
    <PageTitle class="-ml-0.5">Interview</PageTitle>
    <p class="mt-6.5 max-w-140 text-lg">The AI asks you about your jobs, your projects and the times in between. You answer in your own words, in any language, and skip what you like. Then it writes German sentences from your answers, and you decide which ones are true. Only these can stand in your letters.</p>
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
        <DataTopics :topics="topics" :open="id" :preparing="preparing" :problem="problems.questions" class="mt-2" @open="open" @prepare="prepare" />
      </details>
      <template v-if="topic">
        <h1 ref="title" tabindex="-1" :lang="topic.kind === 'station' ? 'de' : undefined" class="job-title" :class="H1">{{ topicTitle(topic).title }}</h1>
        <p class="mt-1.5 text-soft">{{ topicTitle(topic).note }}</p>
        <div class="mt-7 max-w-240">
          <DataAnswers v-if="topic.state === 'open' && answers[id]" :key="id" v-model="answers[id]!" :topic="topic" @type="type" @leave="save" />
          <template v-else>
            <p v-if="topic.state === 'done'" class="text-lg">This topic is done. What it has given stands under <NuxtLink to="/data/facts" class="font-bold underline underline-offset-4 hover:text-primary">My facts</NuxtLink>.</p>
            <p v-else class="text-lg">You have skipped this topic.{{ topic.questions.some(question => question.answer) ? ' Your answers are still here.' : '' }}</p>
            <ul class="mt-5 flex list-disc flex-col gap-1.5 pl-5 text-soft"><li v-for="question in topic.questions" :key="question.text">{{ question.text }}</li></ul>
          </template>
        </div>
      </template>
      <template v-else>
        <h1 ref="title" tabindex="-1" :class="H1">That's all</h1>
        <p class="mt-5 max-w-140 text-lg">You have {{ facts?.length === 1 ? '1 fact' : `${facts?.length || 'no'} facts` }} for your letters. After a new CV, there can be new questions.</p>
        <div class="mt-7 flex flex-wrap gap-2.5"><UButton to="/">See the jobs</UButton><UButton to="/data/facts" color="neutral" variant="outline">My facts</UButton></div>
      </template>
    </section>
    <aside class="bg-writing px-4 pt-3 pb-6 max-desk:hidden desk:col-start-2 desk:row-start-1 desk:overflow-y-auto desk:px-6.5 desk:pt-12">
      <h2 class="mb-3 font-display text-[36px]/none font-extrabold">{{ left ? `${left} ${left === 1 ? 'topic' : 'topics'} left` : 'All topics' }}</h2>
      <DataTopics :topics="topics" :open="id" :preparing="preparing" :problem="problems.questions" @open="open" @prepare="prepare" />
    </aside>
    <div v-if="topic" class="sticky bottom-0 z-10 flex flex-wrap items-center gap-2.5 bg-writing px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] desk:static desk:col-span-2 desk:row-start-2 desk:bg-you desk:px-5.5 desk:py-4.25 [&>button]:max-desk:flex-1 [&>button]:max-desk:px-3">
      <p v-if="problems[id]" role="alert" class="w-full font-bold">{{ problems[id] }}</p>
      <UButton v-if="topic.state !== 'open'" :loading="busy" @click="skip(id, false)">{{ topic.state === 'done' ? 'Answer it again' : 'Bring it back' }}</UButton>
      <UButton v-else color="neutral" variant="outline" :loading="busy" @click="skipIt">Skip this topic</UButton>
    </div>
  </div>
</template>
