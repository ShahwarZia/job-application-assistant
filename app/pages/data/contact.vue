<script setup lang="ts">
import type { Contact } from '~/types'

/** Your name and address, as they stand on top of each letter. The AI never gets them. */
const { setup, incomplete, askAgain } = useSetup()

const FIELDS = [
  { key: 'name', label: 'First and last name', type: 'text', autocomplete: 'name' },
  { key: 'street', label: 'Street and number', type: 'text', autocomplete: 'address-line1' },
  // No hint for the browser: it knows none for both together, and would fill in only one of them.
  { key: 'city', label: 'Postal code and city', type: 'text', autocomplete: undefined },
  { key: 'email', label: 'Email', type: 'email', autocomplete: 'email' },
  { key: 'phone', label: 'Phone', type: 'tel', autocomplete: 'tel' },
] as const
const contact = reactive<Contact>({ name: '', street: '', city: '', email: '', phone: '' })
const loaded = ref(false) // before that, the answer would replace what you type
const saving = ref(false)
const problem = ref('')
const empty = ref<string[]>([]) // the fields that were empty when you clicked "Save"

// Only the first answer counts. After a save, `setup` changes too, but the fields are right already.
watch(() => setup.value?.contact, async (state, before) => {
  if (!state || before) return
  if (state !== 'missing') {
    const { data, error } = await api.GET('/contact')
    if (data) Object.assign(contact, data)
    else problem.value = problemOf(error)
  }
  loaded.value = true
}, { immediate: true })

const back = computed(() => incomplete.value ? '/' : '/data') // Home shows the steps of the first start

async function save() {
  if (saving.value) return
  empty.value = FIELDS.filter(({ key }) => !contact[key].trim()).map(({ key }) => key)
  if (empty.value.length) return document.querySelector<HTMLElement>(`[name=${empty.value[0]}]`)?.focus()
  saving.value = true
  const { error } = await api.PUT('/contact', { body: contact })
  problem.value = error ? problemOf(error) : ''
  if (!error) await askAgain()
  saving.value = false
  if (!error) await navigateTo(setup.value?.profile === 'missing' ? '/data/cv' : back.value)
}
</script>

<template>
  <StartingPage v-if="!setup" />
  <PageBody v-else>
    <PageTitle class="-ml-0.5">Name and address</PageTitle>
    <p class="mt-6.5 max-w-140 text-lg">They go on top of each letter. The AI never gets them, and the app hides them in your CV.</p>
    <!-- novalidate: otherwise the browser shows its own message, in its own language. -->
    <form v-if="loaded" aria-label="Name and address" class="mt-7 flex max-w-140 flex-col gap-4.5" novalidate @submit.prevent="save">
      <UFormField v-for="{ key, label, type, autocomplete } in FIELDS" :key="key" :label="label" :error="empty.includes(key) && !contact[key].trim() ? 'This is missing.' : undefined">
        <UInput v-model="contact[key]" :name="key" :type="type" :autocomplete="autocomplete" maxlength="100" class="w-full" />
      </UFormField>
      <p v-if="problem" role="alert" class="font-bold">{{ problem }}</p>
      <div class="mt-2 flex gap-2.5">
        <UButton type="submit" :loading="saving">Save</UButton>
        <UButton :to="back" color="neutral" variant="outline">Cancel</UButton>
      </div>
    </form>
  </PageBody>
</template>
