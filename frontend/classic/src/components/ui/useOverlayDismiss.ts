import { useEffect, useRef } from 'react'
import { BackPriority, useBackHandler } from '@/lib/backStack'

/**
 * Closes a manual full-screen overlay on system Back (Android / browser)
 * and on Escape, without altering its markup or visuals.
 */
export function useOverlayDismiss(
  open: boolean,
  onClose: () => void,
  priority: number = BackPriority.sheet,
) {
  useBackHandler(open, onClose, priority)

  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      onCloseRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])
}
