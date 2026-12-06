/**
 * Page transitions for the classic (Bento) interface, played on the app's
 * main content when the visible page changes. Same engine as the Material
 * app (src/lib/pageMotion.ts), with shorter, quieter moves:
 *
 * - tab (bottom navigation): the new tab fades in while rising a few pixels
 * - forward (a sub-page opens): it fades in while sliding in from the right
 * - back (back arrow or system back): the same, from the left
 *
 * Scroll follows the same moves: a new page or tab starts at the top, and
 * going back restores where the previous page was scrolled.
 *
 * Pages don't animate themselves: navigation points (tab bar, PageHeader,
 * App) call `requestPageMotion` during commit, before paint, and the host
 * element registered with `usePageMotionHost` plays one animation per update.
 */
import { useLayoutEffect, useRef, type RefObject } from 'react'

export type PageMotion = 'forward' | 'back' | 'tab'

/** The classic interface's moves, all in one place to tune them. */
const BENTO_MOTION = {
  /** Same curve as the drawers (vaul): quick start, long soft landing. */
  moveEasing: 'cubic-bezier(0.32, 0.72, 0, 1)',
  /** The fade is front-loaded (Material emphasized decelerate) so the screen never sits black. */
  fadeEasing: 'cubic-bezier(0.05, 0.7, 0.1, 1)',
  fadeMs: 180,
  tab: { durationMs: 280, risePx: 8 },
  page: { durationMs: 320, shiftPx: 28 },
} as const

/** Strongest first: a tab change wins over the page (un)mounts it causes. */
const STRENGTH: Record<PageMotion, number> = { tab: 3, back: 2, forward: 1 }

let host: HTMLElement | null = null
let intent: PageMotion | null = null
let intentAt = 0
let queued: PageMotion | null = null
let current: Animation[] = []
/** Scroll offsets of the pages under the current one, to restore on back. */
const scrollStack: number[] = []
/** Last offset seen before this update: the new page may already clamp it. */
let lastScrollTop = 0

/**
 * Marks how the next page change should animate (the back button sets
 * `back`). It applies to the changes committed shortly after.
 */
export function markPageMotion(kind: PageMotion) {
  intent = kind
  intentAt = performance.now()
}

/** Asks for a page transition; several requests in one update play once. */
export function requestPageMotion(kind: PageMotion = 'forward') {
  const marked = intent && performance.now() - intentAt < 600 ? intent : null
  const resolved = marked && STRENGTH[marked] > STRENGTH[kind] ? marked : kind
  if (queued === null) {
    queueMicrotask(flush)
    queued = resolved
  } else if (STRENGTH[resolved] > STRENGTH[queued]) {
    queued = resolved
  }
}

/** The phone frame's scroll area on desktop, else the page itself. */
function scroller(el: HTMLElement): HTMLElement {
  return (
    el.closest<HTMLElement>('[data-phone-scroll="true"]') ??
    (document.scrollingElement as HTMLElement | null) ??
    document.documentElement
  )
}

function onScroll(e: Event) {
  if (!host) return
  const el = scroller(host)
  const target = e.target === document ? document.scrollingElement : e.target
  if (target === el) lastScrollTop = el.scrollTop
}

function restoreScroll(kind: PageMotion, el: HTMLElement) {
  if (kind === 'tab') {
    scrollStack.length = 0
    el.scrollTop = 0
  } else if (kind === 'forward') {
    scrollStack.push(lastScrollTop)
    if (scrollStack.length > 20) scrollStack.shift()
    el.scrollTop = 0
  } else {
    el.scrollTop = scrollStack.pop() ?? 0
  }
  lastScrollTop = el.scrollTop
}

function flush() {
  const kind = queued
  queued = null
  intent = null
  if (!kind || !host) return
  restoreScroll(kind, scroller(host))

  for (const a of current) a.cancel()
  current = []
  if (typeof host.animate !== 'function') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

  const { moveEasing, fadeEasing, fadeMs, tab, page } = BENTO_MOTION
  const move =
    kind === 'tab'
      ? { from: `translateY(${tab.risePx}px)`, durationMs: tab.durationMs }
      : {
          from: `translateX(${kind === 'forward' ? page.shiftPx : -page.shiftPx}px)`,
          durationMs: page.durationMs,
        }
  current = [
    host.animate([{ transform: move.from }, { transform: 'none' }], {
      duration: move.durationMs,
      easing: moveEasing,
    }),
    host.animate([{ opacity: 0 }, { opacity: 1 }], { duration: fadeMs, easing: fadeEasing }),
  ]
}

/** Registers the element that page transitions animate. */
export function usePageMotionHost(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    host = ref.current
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    return () => {
      document.removeEventListener('scroll', onScroll, { capture: true })
      if (host === ref.current) host = null
    }
  }, [ref])
}

/**
 * A sub-page: animates the content when it opens and when it closes (as
 * `back` if a back action was marked, else as the next page opening).
 */
export function usePageMotionOnMount(enabled = true) {
  useLayoutEffect(() => {
    if (!enabled) return
    requestPageMotion('forward')
    return () => requestPageMotion('forward')
  }, [enabled])
}

/**
 * Animates when `pageKey` changes (not on first render): a view that switches
 * between its own pages under the same header (settings, calculators), or the
 * app shell when the tab or the top-level page changes.
 */
export function usePageMotionKey(pageKey: string, kind: PageMotion = 'forward') {
  const previous = useRef(pageKey)
  useLayoutEffect(() => {
    if (previous.current === pageKey) return
    previous.current = pageKey
    requestPageMotion(kind)
  }, [pageKey, kind])
}
