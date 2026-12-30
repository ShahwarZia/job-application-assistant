<script setup lang="ts">
import type { Place } from '~/types'

/** All that a letter may say about you. */
const { setup } = useSetup()
const { facts, places, load, add, change, remove, forget } = useFacts()
const problem = ref('')
const ABOUT_ME: Place = { kind: 'about_me', employer: '' } // where the first fact starts
// Only once, and not after each change: `setup` is a new one after the first and the last fact.
watch(() => Boolean(setup.value), async (ready) => { if (ready) problem.value = await load() }, { immediate: true })

// A place stays until you leave the page, also without its last fact. Otherwise a new fact that
// you are typing there would go with it.
const seen = ref<Place[]>([])
watch(facts, (now) => { seen.value = eachOnce([...seen.value, ...(now ?? []).map(fact => fact.place)]) }, { immediate: true })
const groups = computed(() => seen.value.map(place => ({ place, facts: (facts.value ?? []).filter(fact => placeKey(fact.place) === placeKey(place)) })))

/** What you have pressed is gone. So the focus goes to the fact, which can stand at another place now. A deleted one has only its place. */
async function show(place: Place, id?: string) {
  await nextTick()
  const box = id ? `[data-fact="${id}"]` : `[data-place="${CSS.escape(placeKey(place))}"]`
  document.querySelector<HTMLElement>(`${box} > button`)?.focus()
}
</script>

<template>
  <StartingPage v-if="!setup" />
  <PageBody v-else>
    <NuxtLink to="/data" class="mb-3.5 flex min-h-11 w-fit items-center gap-1.5 text-soft hover:text-primary"><PencilChevron back />My data</NuxtLink>
    <PageTitle class="-ml-0.5">My facts</PageTitle>
    <p class="mt-6.5 max-w-160 text-lg">A letter says only what stands here. <template v-if="facts?.length">Click a fact to change it.</template></p>
    <p v-if="problem" role="alert" class="mt-5 font-bold">{{ problem }}</p>
    <div v-if="facts" class="mt-9 flex max-w-240 flex-col gap-9">
      <section v-for="group in groups" :key="placeKey(group.place)" :data-place="placeKey(group.place)" :aria-label="placeLabel(group.place)">
        <h2 class="mb-3.5 font-display text-[30px]/none font-extrabold wrap-anywhere desk:text-[36px]/none">{{ placeLabel(group.place) }}</h2>
        <ul v-if="group.facts.length" class="flex flex-col gap-px">
          <li v-for="fact in group.facts" :key="fact.id" :data-fact="fact.id">
            <DataFact :fact="fact" :place="fact.place" :places="places" :save="now => change(fact.id, now)" :remove="() => remove(fact.id)" :done="id => show(group.place, id)" @forget="forget(fact.id)" />
          </li>
        </ul>
        <DataFact :place="group.place" :places="places" :save="add" :done="id => show(group.place, id)">Add a fact</DataFact>
      </section>
      <DataFact v-if="!groups.length" :place="ABOUT_ME" :places="places" :save="add" :done="id => show(ABOUT_ME, id)">Add your first fact</DataFact>
    </div>
  </PageBody>
</template>
