/**
 * Keeps the screen on while `active`. The system drops the lock each time the app
 * goes to the background, so it is asked again on return.
 *
 * Shared by both interfaces: relative imports only.
 */
import { useEffect } from 'react'

interface Lock {
  release: () => Promise<void>
}

export function useScreenAwake(active: boolean): void {
  useEffect(() => {
    if (!active) return
    const nav = navigator as unknown as { wakeLock?: { request: (type: 'screen') => Promise<Lock> } }
    let lock: Lock | null = null
    let stopped = false
    const acquire = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const next = await nav.wakeLock?.request('screen')
        if (!next) return
        const previous = lock
        if (stopped) await next.release()
        else lock = next
        // Two requests can overlap when the app comes back quickly: keep one lock only.
        if (!stopped) await previous?.release()
      } catch {
        // Not supported, or refused (battery saver).
      }
    }
    const onVisible = () => void acquire()
    void acquire()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release().catch(() => undefined)
    }
  }, [active])
}
