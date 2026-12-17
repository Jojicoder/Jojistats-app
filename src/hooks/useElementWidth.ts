import { useCallback, useState } from "react"

/**
 * The rendered width of the element the ref is attached to, never below `min`.
 * A callback ref, so it also works for elements that mount after loading.
 */
export function useElementWidth(min: number) {
  const [width, setWidth] = useState(min)
  const ref = useCallback(
    (element: Element | null) => {
      if (!element) return
      const observer = new ResizeObserver(([entry]) => {
        setWidth(Math.max(min, Math.round(entry.contentRect.width)))
      })
      observer.observe(element)
      return () => observer.disconnect()
    },
    [min]
  )
  return [ref, width] as const
}
