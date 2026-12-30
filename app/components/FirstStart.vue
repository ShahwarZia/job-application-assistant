<script setup lang="ts">
import type { Setup } from '~/composables/useSetup'

/** The first start: what the app needs from you before it can search for jobs. */
const { setup } = defineProps<{ setup: Setup }>()

const FIELDS = ['Name', 'Street', 'City', 'Email', 'Phone']
const QUESTIONS = ['What did you build?', 'Who uses it today?']

// `me` is the whole me.toml. It needs facts too, so it is only done after the interview.
const states = computed(() => [setup.contact, setup.profile, setup.me])
const current = computed(() => states.value.findIndex(state => state !== 'ok') + 1) // 0: all done

// The steps are done and only the model is left, so "Three steps" would be wrong.
const title = computed(() => current.value ? 'Three steps, then your first jobs' : 'One setting, then your first jobs')

/** What is wrong with the open step. */
const problem = computed(() => states.value[current.value - 1] === 'broken' ? 'broken' : 'missing')

const { topics, load } = useInterview()
watch(current, (step) => { if (step === 3) load() }, { immediate: true }) // you can have answered some questions already
</script>

<template>
  <div>
    <PageTitle class="-ml-0.5 desk:-ml-[3px]">{{ title }}</PageTitle>
    <ModelNotice v-if="setup.model !== 'ok'" :state="setup.model" class="mt-6.5 desk:mt-8" />
    <!-- The height of all that stands above and below the sheets. The notice needs some of it. -->
    <ol class="mt-6.5 -ml-1 grid desk:mt-8 desk:ml-0 desk:grid-cols-4 desk:gap-x-8.5" :class="setup.model === 'ok' ? '[--around-sheet:450px]' : '[--around-sheet:540px]'">
      <SetupStep
        :number="1" title="Contact" what="Your name and address"
        text="They go on top of each letter. The AI never gets them."
        phone-text="Your name and address for the top of each letter. The AI never gets them."
        :done="setup.contact === 'ok'" :now="current === 1"
      >
        <template #sheet>
          <div class="flex h-full flex-col justify-between bg-paper px-[10.3cqw] py-[12.9cqw]">
            <div v-for="field in FIELDS" :key="field" class="border-b-[0.9cqw] border-sheet-line pb-[2.2cqw] text-[6cqw] text-soft">{{ field }}</div>
          </div>
        </template>
        <p v-if="setup.contact === 'broken'" class="mb-3">Your me.toml is broken. The terminal says why.</p>
        <UButton to="/data/contact" block>Start</UButton>
      </SetupStep>
      <SetupStep
        :number="2" title="Your CV" what="Upload it as a PDF"
        text="The app finds your jobs and skills in it. You check every entry."
        phone-text="The app finds your jobs and skills in it. You check every entry."
        :done="setup.profile === 'ok'" :now="current === 2"
      >
        <template #sheet>
          <div class="flex h-full flex-col justify-between bg-sheet px-[10.3cqw] py-[12.9cqw] text-sheet-mark">
            <svg viewBox="0 0 72 92" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" class="w-[31cqw]"><path d="M35 88C36 62 37 34 36 6M10 33C20 26 29 15 36 5c6 11 14 20 25 27" /></svg>
            <span class="font-display text-[32.8cqw]/[0.8] font-extrabold">CV.pdf</span>
          </div>
        </template>
        <!-- A new CV is no way out: the API compares it with the saved profile first. -->
        <template v-if="problem === 'broken'">Your saved profile is broken. The terminal says why.</template>
        <UButton v-else to="/data/cv" block>Choose your CV</UButton>
      </SetupStep>
      <SetupStep
        :number="3" title="Interview" what="Answer a few questions"
        text="About your projects and how you work. Your answers become the facts for your letters."
        phone-text="Your answers about your projects become the facts for your letters."
        :done="setup.me === 'ok'" :now="current === 3"
      >
        <template #sheet>
          <!-- Two short questions with lines for the answers, so it looks like an interview. -->
          <div class="flex h-full flex-col justify-between bg-sheet px-[10.3cqw] pt-[11cqw] pb-[14cqw]">
            <div v-for="question in QUESTIONS" :key="question">
              <p class="text-[7.8cqw]/[1.2] font-bold text-soft">{{ question }}</p>
              <div v-for="line in 2" :key="line" class="mt-[11cqw] border-b-[0.9cqw] border-stack-back" />
            </div>
          </div>
        </template>
        <template v-if="problem === 'broken'">Your me.toml is broken. The terminal says why.</template>
        <!-- Short, because the button is as narrow as its step. -->
        <UButton v-else to="/data/interview" block>{{ topics.length ? 'Go on' : 'Start the interview' }}</UButton>
      </SetupStep>
      <SetupStep
        title="First jobs" what="The app searches by itself"
        text="It takes the job titles from your profile. Then you pick."
        phone-text="The app searches by itself. Then you pick."
        last
      >
        <template #sheet>
          <div class="absolute inset-0 hidden translate-x-[5px] -translate-y-[3px] rotate-[2.200deg] bg-stack-back desk:block" />
          <div class="absolute inset-0 hidden -translate-x-1 -translate-y-1 -rotate-[1.800deg] bg-stack-middle desk:block" />
          <svg viewBox="0 0 595 842" preserveAspectRatio="xMinYMin slice" fill="none" class="absolute inset-0 size-full bg-stack-front">
            <path d="M64 74h400M64 118h250" stroke-width="22" class="stroke-stack-title" />
            <path d="M62 210h460M62 252h420M62 294h452M62 336h300M62 420h440M62 462h460M62 504h380M62 546h210" stroke-width="12" class="stroke-stack-text" />
          </svg>
        </template>
      </SetupStep>
    </ol>
  </div>
</template>
