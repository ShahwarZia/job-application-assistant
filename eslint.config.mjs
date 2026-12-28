import withNuxt from './.nuxt/eslint.config.mjs'

// `pnpm types` writes this file, so nobody corrects it by hand.
export default withNuxt({ ignores: ['app/types/api.d.ts'] })
