/**
 * Long lists drawn a part at a time: the first items at once, the next ones while the user
 * scrolls, well before they come into view. Drawing 400 exercises or years of workouts in one
 * go froze the page for up to a second on a phone.
 *
 * Shared by both interfaces: relative imports only.
 */
import { startTransition, useCallback, useState, type ReactNode } from 'react'

/** How far below the visible part the next items are drawn (px). */
const AHEAD_PX = 1600

/**
 * How many items to draw. Starts again at `first` when `items` changes (new search, new sort).
 * Put `sentinel` at the end of the list while some items are left out.
 */
export function useGrowingLimit(
  items: readonly unknown[],
  { first = 20, step = 40 }: { first?: number; step?: number } = {},
): { limit: number; sentinel: ReactNode } {
  const [state, setState] = useState({ items, limit: first })
  let limit = state.limit
  if (state.items !== items) {
    limit = first
    setState({ items, limit })
  }

  // A new ref for each limit, so a sentinel that is still in range after growing fires again.
  const watch = useCallback(
    (node: HTMLElement | null) => {
      if (!node) return
      const observer = new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        observer.disconnect()
        startTransition(() =>
          setState((prev) => (prev.items === items && prev.limit === limit ? { items, limit: limit + step } : prev)),
        )
      })
      observer.observe(node)
      return () => observer.disconnect()
    },
    [items, limit, step],
  )

  return {
    limit,
    sentinel: (
      <span aria-hidden data-list-sentinel style={{ position: 'relative', display: 'block', height: 0, overflow: 'visible', pointerEvents: 'none' }}>
        <span ref={watch} style={{ position: 'absolute', bottom: 0, left: 0, width: 1, height: AHEAD_PX }} />
      </span>
    ),
  }
}

/** `items.map(render)`, a part at a time. */
export function GrowingList<T>({
  items,
  render,
  first,
  step,
}: {
  items: readonly T[]
  render: (item: T, index: number) => ReactNode
  first?: number
  step?: number
}) {
  const { limit, sentinel } = useGrowingLimit(items, { first, step })
  return (
    <>
      {items.slice(0, limit).map(render)}
      {items.length > limit && sentinel}
    </>
  )
}
