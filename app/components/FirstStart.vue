<script setup lang="ts">
import type { Setup } from '~/composables/useSetup'

/** The first start: what the app needs from you before it can search for jobs. */
const { setup } = defineProps<{ setup: Setup }>()

const FIELDS = ['Name', 'Street', 'City', 'Email', 'Phone']

// me.toml holds your contact details and the facts of the interview, so it counts for both.
const states = computed(() => [setup.me, setup.profile, setup.me])
const current = computed(() => states.value.findIndex(state => state !== 'ok') + 1) // 0: all done

const hint = computed(() => {
  const problem = states.value[current.value - 1] === 'broken' ? 'broken' : 'missing'
  return `This page comes later. Until then, the terminal says which file is ${problem}.`
})
</script>

<template>
  <div>
    <PageTitle class="-ml-0.5 desk:-ml-[3px]">Three steps, then your first jobs</PageTitle>
    <ol class="mt-6.5 -ml-1 grid desk:mt-8 desk:ml-0 desk:grid-cols-4 desk:gap-x-8.5">
      <SetupStep
        :number="1" title="Contact" what="Your name and address"
        text="They go on top of each letter. The AI never gets them."
        phone-text="Your name and address for the top of each letter. The AI never gets them."
        :done="setup.me === 'ok'" :now="current === 1"
      >
        <template #sheet>
          <div class="flex h-full flex-col justify-between bg-paper px-6 py-7.5">
            <div v-for="field in FIELDS" :key="field" class="border-b-2 border-sheet-line pb-[5px] text-[14px] text-soft">{{ field }}</div>
          </div>
        </template>
        {{ hint }}
      </SetupStep>
      <SetupStep
        :number="2" title="Your CV" what="Upload it as a PDF"
        text="The app finds your jobs and skills in it. You check every entry."
        phone-text="The app finds your jobs and skills in it. You check every entry."
        :done="setup.profile === 'ok'" :now="current === 2"
      >
        <template #sheet>
          <div class="flex h-full flex-col justify-between bg-sheet px-6 py-7.5 text-sheet-mark">
            <svg viewBox="0 0 72 92" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" class="h-23 w-18"><path d="M35 88C36 62 37 34 36 6M10 33C20 26 29 15 36 5c6 11 14 20 25 27" /></svg>
            <span class="font-display text-[76px]/[0.8] font-extrabold">CV.pdf</span>
          </div>
        </template>
        {{ hint }}
      </SetupStep>
      <!-- Never the open step: it needs the same file as step 1. -->
      <SetupStep
        :number="3" title="Interview" what="Answer a few questions"
        text="About your projects and how you work. Your answers become the facts for your letters."
        phone-text="Your answers about your projects become the facts for your letters."
        :done="setup.me === 'ok'"
      >
        <template #sheet>
          <div class="flex h-full flex-col justify-between bg-sheet px-6 pt-6.5 pb-8.5">
            <span class="font-display text-[37px]/[0.98] font-extrabold text-soft">Which of your projects do people really use?</span>
            <div class="flex flex-col gap-6.5"><div v-for="line in 4" :key="line" class="border-b-2 border-stack-back" /></div>
          </div>
        </template>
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
          <svg viewBox="0 0 595 842" preserveAspectRatio="none" fill="none" class="absolute inset-0 size-full bg-stack-front">
            <path d="M64 74h400M64 118h250" stroke-width="22" class="stroke-stack-title" />
            <path d="M62 210h460M62 252h420M62 294h452M62 336h300M62 420h440M62 462h460M62 504h380M62 546h210" stroke-width="12" class="stroke-stack-text" />
          </svg>
        </template>
      </SetupStep>
    </ol>
    <p v-if="setup.model === 'missing'" class="mt-2 desk:mt-8">The settings for the model are missing. Copy <code>.env.example</code> to <code>.env</code> and fill it in.</p>
    <p v-else-if="setup.model === 'broken'" class="mt-2 desk:mt-8">The settings for the model can't be used. The terminal says why.</p>
  </div>
</template>
