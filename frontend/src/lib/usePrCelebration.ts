/**
 * "Just became a record" for live record animations (both interfaces; the
 * classic one imports this file with a relative path, so no `@/` imports).
 *
 * The state of each key is remembered for the whole page, so an animation
 * plays once when a set turns into a record, not again when the workout is
 * reopened or a row is re-mounted. A key first seen already "on" (after a
 * reload) does not animate.
 */
import { useEffect, useState } from 'react'

const seen = new Map<string, { on: boolean; at: number }>()

export function usePrCelebration(key: string, on: boolean, ms = 1400): boolean {
  const [, rerender] = useState(0)
  useEffect(() => {
    const prev = seen.get(key)
    // Idempotent (React StrictMode runs effects twice): only a real change is recorded.
    if (!prev || prev.on !== on) seen.set(key, { on, at: prev ? Date.now() : 0 })
    const s = seen.get(key)!
    const left = s.on ? s.at + ms - Date.now() : 0
    if (left <= 0) return
    rerender((n) => n + 1)
    const timer = window.setTimeout(() => rerender((n) => n + 1), left)
    return () => window.clearTimeout(timer)
  }, [key, on, ms])
  const s = seen.get(key)
  // Turned on in this very render (the effect records it right after).
  if (s && !s.on && on) return true
  return Boolean(s && s.on && on && Date.now() - s.at < ms)
}
