import { useMediaQuery } from '@vueuse/core'

/** Whether four columns fit. The same width as `desk` in main.css, for what CSS can't decide. */
export const useIsDesk = () => useMediaQuery('(min-width: 71rem)')
