<template>
  <!-- At the top: at the bottom, a message would cover the buttons of a page. -->
  <UApp :toaster="{ position: 'top-right' }">
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
