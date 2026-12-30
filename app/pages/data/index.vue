<script setup lang="ts">
/** What the app knows about you. Your changes count after "Save", because a half typed city would change the search. */
const { setup } = useSetup()
const { saved, mine, contact, saving, isChanged, undo, loadProfile, loadContact, save } = useMyData()
const { pieces } = useCv()
const tellSaved = useSavedMessage()
const { facts, load: loadFacts } = useFacts()
const { interview, topics, load: loadInterview } = useInterview()
const left = computed(() => topics.value.filter(topic => topic.state === 'open').length)
const factsProblem = ref<string>() // undefined until both have answered

async function loadFactsToo() {
  [factsProblem.value] = await Promise.all([loadFacts(), loadInterview()])
}

const problem = ref('')
watch(setup, async (ready) => {
  if (!ready) return
  loadContact()
  loadFactsToo()
  problem.value = await loadProfile()
}, { immediate: true })

const whyNot = computed(() => mine.value && isChanged.value ? whyNotSaved(mine.value, mine.value.city ?? '') : '')

/** The bar with "Save" comes with your first letter, and would cover the field that you type in. */
const fields = useTemplateRef('fields')
watch(isChanged, async (now) => {
  await nextTick()
  if (now && fields.value?.contains(document.activeElement)) document.activeElement!.scrollIntoView({ block: 'nearest' })
})

async function saveIt() {
  const before = saved.value
  problem.value = await save()
  if (!problem.value && saved.value) await tellSaved(before, saved.value)
}
const H2 = 'mb-3.5 font-display text-[30px]/none font-extrabold desk:text-[36px]/none'
</script>

<template>
  <StartingPage v-if="!setup" />
  <div v-else class="flex flex-1 flex-col bg-found max-desk:mt-3.5 desk:grid desk:h-dvh desk:flex-none desk:grid-cols-[minmax(0,1fr)_clamp(22rem,32%,30rem)]">
    <div class="flex flex-col desk:overflow-y-auto">
      <div class="flex-1 px-5 pt-4.5 pb-10 desk:px-5.5 desk:pt-11">
        <PageTitle class="-ml-0.5">My data</PageTitle>
        <p v-if="problem" role="alert" class="mt-7 font-bold">{{ problem }}</p>
        <div v-if="mine" ref="fields" class="mt-8 flex flex-col gap-10 [&_:is(input,button,li)]:scroll-mb-32">
          <section aria-label="Skills">
            <h2 :class="H2">Skills</h2>
            <p class="mb-4 max-w-150 text-soft">Drag those that you want to work with to the front. The app shows them first, so you see at once if a job uses them.</p>
            <DataSortable v-model="mine.skills" what="skill" :max="LIMITS.skills" :max-length="40" />
          </section>
          <section aria-label="Search">
            <h2 :class="H2">Search</h2>
            <p class="mb-4 max-w-150 text-soft">Job titles, up to {{ LIMITS.search_terms }}. The app searches for the first four, so drag the best ones to the front.</p>
            <DataSortable v-model="mine.search_terms" what="job title" :max="LIMITS.search_terms" :max-length="60" />
            <div class="mt-6 grid max-w-180 grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-3">
              <UFormField label="City"><UInput :model-value="mine.city ?? ''" maxlength="60" class="w-full" @update:model-value="mine.city = String($event) || null" /></UFormField>
              <UFormField label="How far away"><USelect v-model="mine.radius_km" :items="radiusSteps(mine.radius_km)" class="w-full" /></UFormField>
            </div>
          </section>
          <section v-if="mine.languages.length" aria-label="Languages" class="max-w-180">
            <h2 :class="H2">Languages</h2>
            <p class="mb-4 text-soft">The app compares them with what a job asks for.</p>
            <div class="grid gap-3 sm:grid-cols-2">
              <UFormField v-for="language in mine.languages" :key="language.language" :label="language.language"><UInput :model-value="language.level ?? ''" maxlength="40" class="w-full" @update:model-value="language.level = String($event).trim() ? String($event) : null" /></UFormField>
            </div>
          </section>
        </div>
      </div>
      <!-- On a phone it stands above the menu. -->
      <div v-if="isChanged" class="sticky bottom-0 z-10 flex flex-wrap items-center gap-2.5 bg-writing px-5 py-3.5 max-desk:bottom-19.5 desk:px-5.5">
        <p v-if="whyNot" role="alert" class="w-full font-bold">{{ whyNot }}</p>
        <UButton :disabled="Boolean(whyNot)" :loading="saving" @click="saveIt">Save</UButton>
        <UButton color="neutral" variant="outline" :disabled="saving" @click="undo">Undo all changes</UButton>
      </div>
    </div>
    <aside class="flex flex-col gap-10 bg-writing px-5 pt-7 pb-26 desk:overflow-y-auto desk:px-6.5 desk:pt-12 desk:pb-8">
      <section aria-label="Name and address">
        <h2 :class="H2">Name and address</h2>
        <address v-if="contact" class="bg-paper px-6 py-5.5 font-letter text-letter not-italic wrap-anywhere">
          <strong>{{ contact.name }}</strong><br>{{ contact.street }}<br>{{ contact.city }}<br>{{ contact.email }}<br>{{ contact.phone }}
        </address>
        <p class="my-4 text-soft">On top of each letter. The AI never gets them.</p>
        <UButton to="/data/contact" color="neutral" variant="outline" size="lg">{{ setup.contact === 'missing' ? 'Add' : 'Change' }}</UButton>
      </section>
      <section aria-label="Your CV">
        <h2 :class="H2">Your CV</h2>
        <p class="mb-4 text-soft">{{ setup.profile === 'missing' ? 'The app finds your skills and jobs in it. You check every entry.' : 'You have a new one? You see what is new in it and choose what to take.' }}</p>
        <UButton to="/data/cv" color="neutral" variant="outline" size="lg">{{ pieces ? 'Go on with your CV' : setup.profile === 'missing' ? 'Read your CV' : 'Read a new CV' }}</UButton>
      </section>
      <section aria-label="Your facts">
        <h2 :class="H2">Your facts</h2>
        <!-- Not before the answers, or the buttons would change their names right under your finger. -->
        <template v-if="factsProblem !== undefined || (facts && interview)">
          <p v-if="factsProblem" role="alert" class="mb-4 font-bold">{{ factsProblem }}</p>
          <p v-else class="mb-4 text-soft">
            {{ facts?.length ? `${facts.length} ${facts.length === 1 ? 'fact' : 'facts'}. A letter says only what stands there.` : 'A letter says only what is a fact. The interview makes facts of your answers.' }}
            <template v-if="left">The interview has {{ left }} open {{ left === 1 ? 'topic' : 'topics' }}.</template>
          </p>
          <div class="flex flex-wrap gap-2.5">
            <UButton to="/data/interview" color="neutral" variant="outline" size="lg">{{ wayToInterview(topics) }}</UButton>
            <UButton v-if="facts" to="/data/facts" color="neutral" variant="outline" size="lg">{{ facts.length ? 'Change facts' : 'Write a fact' }}</UButton>
          </div>
        </template>
      </section>
    </aside>
  </div>
</template>
