import type { Page } from '@playwright/test'

/**
 * Stops the clock of the page, so only `clock.runFor()` moves it. After `clock.install()` alone, it
 * runs on with the real time. On a slow PC, a pause that the test counts would then end too early.
 */
export const stopClock = (page: Page) => page.clock.pauseAt(Date.now() + 60_000) // it can only go forward
