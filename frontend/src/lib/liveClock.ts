/**
 * Workout clock and rest timer without a per-second state update.
 *
 * The app state only holds an anchor (a value and the moment it was true); the
 * value "now" is computed from it. Only the components that show a time tick
 * (useTick), so a running workout no longer re-renders the whole app and rewrites
 * the whole history to the storage every second. The time spent with the screen
 * locked or the app closed is counted, as it comes from the wall clock.
 *
 * Shared by both interfaces: relative imports only.
 */
import { useEffect, useState } from 'react'

export interface SessionClock {
  /** Seconds of workout at lastTickAtMs (total when paused). */
  elapsedSeconds: number
  lastTickAtMs?: number
  paused: boolean
}

export interface RestClock {
  running: boolean
  durationSeconds: number
  /** Remaining (or elapsed when counting up) at lastUpdatedAtMs. */
  remainingSeconds: number
  lastUpdatedAtMs: number
}

/** Longest rest shown (99:59). */
const MAX_REST_SECONDS = 5999

/** Whole seconds since `sinceMs` (0 if the clock went back). */
function secondsSince(sinceMs: number, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - sinceMs) / 1000))
}

export function sessionElapsedSeconds(session: SessionClock, nowMs = Date.now()): number {
  if (session.paused || session.lastTickAtMs === undefined) return session.elapsedSeconds
  return session.elapsedSeconds + secondsSince(session.lastTickAtMs, nowMs)
}

/** The same timer, anchored at `nowMs` (to pause it or change its time). */
export function settleRest<T extends RestClock>(timer: T, countUp: boolean, nowMs = Date.now()): T {
  if (!timer.running) return timer
  const delta = secondsSince(timer.lastUpdatedAtMs, nowMs)
  if (delta === 0) return timer
  return {
    ...timer,
    remainingSeconds: countUp
      ? Math.min(MAX_REST_SECONDS, timer.remainingSeconds + delta)
      : Math.max(0, timer.remainingSeconds - delta),
    lastUpdatedAtMs: timer.lastUpdatedAtMs + delta * 1000,
  }
}

/** End of a running countdown (ms), null when nothing will end. */
export function restEndsAtMs(timer: RestClock, countUp: boolean): number | null {
  return timer.running && !countUp ? timer.lastUpdatedAtMs + timer.remainingSeconds * 1000 : null
}

/**
 * Re-renders the component each time a whole second has passed since `anchorMs`
 * while `active`, and when the app comes back to the foreground.
 */
export function useTick(active: boolean, anchorMs: number): void {
  const [, setCount] = useState(0)
  useEffect(() => {
    if (!active) return
    const render = () => setCount((n) => n + 1)
    let timeout = 0
    const schedule = () => {
      const sincePrevious = (((Date.now() - anchorMs) % 1000) + 1000) % 1000
      // A few ms late rather than early: early would show the same second again.
      timeout = window.setTimeout(() => {
        render()
        schedule()
      }, 1000 - sincePrevious + 5)
    }
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      window.clearTimeout(timeout)
      render()
      schedule()
    }
    schedule()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [active, anchorMs])
}

/** Seconds of the workout, live. */
export function useSessionElapsed(session: SessionClock | null): number {
  useTick(Boolean(session && !session.paused && session.lastTickAtMs !== undefined), session?.lastTickAtMs ?? 0)
  return session ? sessionElapsedSeconds(session) : 0
}

/** The rest timer with its remaining time, live. */
export function useLiveRest<T extends RestClock>(timer: T, countUp: boolean): T {
  useTick(timer.running, timer.lastUpdatedAtMs)
  return settleRest(timer, countUp)
}

/** Calls `onEnd` once when a running countdown reaches zero (or at once if it already has). */
export function useRestEnd(timer: RestClock, countUp: boolean, onEnd: () => void): void {
  const endsAt = restEndsAtMs(timer, countUp)
  useEffect(() => {
    if (endsAt === null) return
    let done = false
    let timeout = 0
    const check = () => {
      if (done) return
      window.clearTimeout(timeout)
      const left = endsAt - Date.now()
      if (left <= 0) {
        done = true
        onEnd()
      } else {
        timeout = window.setTimeout(check, left)
      }
    }
    // Timers sleep while the phone is locked: check again on return.
    const onVisible = () => {
      if (document.visibilityState === 'visible') check()
    }
    check()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      done = true
      window.clearTimeout(timeout)
      document.removeEventListener('visibilitychange', onVisible)
    }
    // onEnd only uses refs and state setters: the end time alone decides.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt])
}
