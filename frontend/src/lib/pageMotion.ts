/**
 * Page transitions (Material 3 motion patterns), played on the app's main
 * content when the visible page changes:
 *
 * - forward (a sub-page opens): shared axis X, the new page slides in from the right
 * - back (back arrow or system back): shared axis X from the left
 * - tab (bottom navigation): fade through, a quick fade + scale up
 *
 * Scroll follows the same moves: a new page or tab starts at the top, and
 * going back restores where the previous page was scrolled.
 *
 * Pages don't animate themselves: navigation points (tab bar, PageHeader,
 * App) call `requestPageMotion` during commit, before paint, and the host
 * element registered with `usePageMotionHost` plays one animation per update.
 */
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { Motion } from '@/theme/m3/tokens.generated'

export type PageMotion = 'forward' | 'back' | 'tab'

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

const bezier = (v: readonly number[]) => `cubic-bezier(${v.join(',')})`
const DECELERATE = bezier(Motion.EasingEmphasizedDecelerateCubicBezier)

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
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

  for (const a of current) a.cancel()
  if (kind === 'tab') {
    current = [
      host.animate(
        [
          { opacity: 0, transform: 'scale(0.96)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: Motion.DurationMedium2, easing: DECELERATE },
      ),
    ]
    return
  }
  const from = kind === 'forward' ? '40px' : '-40px'
  current = [
    host.animate(
      [{ transform: `translateX(${from})` }, { transform: 'none' }],
      { duration: Motion.DurationMedium4, easing: DECELERATE },
    ),
    host.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: Motion.DurationShort4,
      delay: Motion.DurationShort1,
      easing: 'linear',
      fill: 'backwards',
    }),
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
 * For a view that switches between its own pages while keeping the same
 * header (settings, calculators): animates when `pageKey` changes.
 */
export function usePageMotionKey(pageKey: string) {
  const previous = useRef(pageKey)
  useLayoutEffect(() => {
    if (previous.current === pageKey) return
    previous.current = pageKey
    requestPageMotion('forward')
  }, [pageKey])
}
