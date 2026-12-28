import { useEventListener } from '@vueuse/core'

/**
 * Runs something now, or after the click if you are pressing the mouse.
 *
 * A click on a button leaves a text field as soon as you press the mouse. If the letter got
 * shorter then, the button would move away before you release it, and the click would hit
 * nothing. So whatever moves the letter waits for the click. A tap has the same two events.
 */
export function useAfterPress() {
  let isPressed = false
  let waiting: (() => unknown)[] = []

  useEventListener(window, 'mousedown', () => { isPressed = true }, { capture: true })
  // After a drag there is no "mouseup". And setTimeout, because the click comes after both.
  useEventListener(window, ['mouseup', 'dragend'], () => {
    isPressed = false
    setTimeout(() => {
      const all = waiting
      waiting = []
      for (const run of all) run()
    })
  }, { capture: true })

  return (run: () => unknown) => { if (isPressed) waiting.push(run); else run() }
}
