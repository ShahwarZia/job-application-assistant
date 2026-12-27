<script setup lang="ts">
/**
 * No letter can be written without the settings for the model, and no step above asks for
 * them. So this stands above the steps, where you can't miss it.
 */
defineProps<{ state: 'missing' | 'broken' }>()
</script>

<template>
  <section aria-labelledby="model-notice" class="flex gap-3.5 border-2 border-primary bg-paper px-4 py-4 desk:items-center desk:gap-5 desk:px-6">
    <PencilCircle aria-hidden="true" class="flex-none font-display text-[32px]/none font-extrabold desk:text-[34px]/none">!</PencilCircle>
    <div class="min-w-0">
      <h2 id="model-notice" class="mb-1 font-display text-[30px]/none font-extrabold desk:text-[34px]/none">
        {{ state === 'missing' ? 'The key for the AI model is missing' : 'The settings for the AI model don\'t work' }}
      </h2>
      <p v-if="state === 'missing'">
        Without it, the app can't write letters. Copy <code class="font-bold">.env.example</code> to <code class="font-bold">.env</code>, put your key behind <code class="font-bold">LLM_API_KEY=</code> and reload this page.
      </p>
      <p v-else>
        Without them, the app can't write letters. The terminal says what is wrong. Correct <code class="font-bold">.env</code> and reload this page.
      </p>
    </div>
  </section>
</template>
