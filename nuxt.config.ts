export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  modules: ['@nuxt/ui', '@nuxt/eslint'],
  css: ['~/assets/css/main.css'],
  // The name in the browser tab, and the language, so that screen readers pronounce the
  // texts correctly and the browser doesn't offer to translate them from a wrong one.
  app: { head: { title: 'Application assistant', htmlAttrs: { lang: 'en' } } },
  // Only you use this app, on your own PC. So nothing has to be rendered on a server for
  // search engines. The server still checks the host name and passes requests on to the API.
  ssr: false,
  // The fonts come from npm packages, so no page and no build asks Google for them.
  // The design has no dark mode, and Nuxt UI would turn one on by itself.
  ui: { fonts: false, colorMode: false },
  // The icons are part of the build too. Without this, the page would ask api.iconify.design.
  icon: { provider: 'none' },
  // The demo, on purpose: if a setting is missing, the page shows the fictional person and
  // never your real letters. Only scripts/serve.mjs sets the address of your own API.
  // `extraHost` is one more name for the app, from NUXT_EXTRA_HOST. See server/middleware/host.ts.
  runtimeConfig: { apiUrl: 'http://127.0.0.1:8001', extraHost: '' },
  telemetry: false,
})
