import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'

/** Smaller differences are browser bars, not a keyboard. */
const MIN_KEYBOARD_PX = 60

/** Height (px) the keyboard covers at the bottom of the page; 0 once the page itself has shrunk. */
export function keyboardInsetOf(
  innerHeight: number,
  viewport: { height: number; offsetTop: number; scale: number },
): number {
  const covered = innerHeight - viewport.height * viewport.scale - viewport.offsetTop
  return covered > MIN_KEYBOARD_PX ? Math.round(covered) : 0
}

/**
 * Bottom offset that keeps a sheet above the keyboard.
 *
 * Replaces vaul's `repositionInputs`: it only listens to the visual viewport, so when Android
 * shrinks the window just after it, the sheet stayed raised by the keyboard height a second
 * time and its field went off the top of the screen.
 * In the Android app the window always shrinks (Capacitor SystemBars), so there is nothing to add.
 */
export function useKeyboardInset(active: boolean): number {
  const [inset, setInset] = useState(0)

  useEffect(() => {
    const viewport = window.visualViewport
    if (!active || !viewport || Capacitor.getPlatform() === 'android') return
    const update = () => setInset(keyboardInsetOf(window.innerHeight, viewport))
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    window.addEventListener('resize', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      setInset(0)
    }
  }, [active])

  return inset
}