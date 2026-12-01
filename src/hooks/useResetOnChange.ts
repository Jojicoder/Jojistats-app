import { useState } from "react"

/**
 * Runs `reset` while rendering, as soon as any value in `keys` changes, so the
 * component never paints state left over from the previous values. It does not
 * run on the first render: initial state should already be the reset state.
 *
 * `reset` may only set state that belongs to the calling component.
 * See https://react.dev/learn/you-might-not-need-an-effect
 */
export function useResetOnChange(keys: readonly unknown[], reset: () => void) {
  const [previous, setPrevious] = useState(keys)
  if (keys.some((key, index) => !Object.is(key, previous[index]))) {
    setPrevious(keys)
    reset()
  }
}
