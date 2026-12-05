/**
 * Haptic feedback (short vibrations) so taps feel physical.
 *
 * Native app: @capacitor/haptics (Android / iOS haptic engine).
 * Web: navigator.vibrate where supported (Android browsers); no-op elsewhere.
 *
 * Every button gets a light tap through one global listener
 * (`installGlobalHaptics`). An element (or an ancestor) can pick another
 * feel with `data-haptic="select|toggle|confirm|success|warning|heavy|none"`;
 * switches, tabs, chips and destructive actions are detected automatically.
 */
import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'

export type HapticKind = 'tap' | 'select' | 'toggle' | 'confirm' | 'success' | 'warning' | 'heavy'

let enabled = true
const native = Capacitor.isNativePlatform()

/** Mirrors the "Retours haptiques" setting. */
export function syncHapticsEnabled(value: boolean | undefined): void {
  enabled = value !== false
}

const WEB_PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 8,
  select: 6,
  toggle: 12,
  confirm: 18,
  success: [14, 50, 24],
  warning: [24, 60, 24],
  heavy: 30,
}

export function haptic(kind: HapticKind = 'tap'): void {
  if (!enabled) return
  try {
    if (native) {
      switch (kind) {
        case 'tap':
        case 'select':
          void Haptics.impact({ style: ImpactStyle.Light })
          break
        case 'toggle':
        case 'confirm':
          void Haptics.impact({ style: ImpactStyle.Medium })
          break
        case 'heavy':
          void Haptics.impact({ style: ImpactStyle.Heavy })
          break
        case 'success':
          void Haptics.notification({ type: NotificationType.Success })
          break
        case 'warning':
          void Haptics.notification({ type: NotificationType.Warning })
          break
      }
      return
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(WEB_PATTERNS[kind])
    }
  } catch {
    // Haptics unavailable: ignore.
  }
}

/** Long vibration pattern (rest timer finished), even on the web. */
export function hapticAlarm(): void {
  try {
    if (native) {
      void Haptics.vibrate({ duration: 450 })
      return
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([180, 90, 180])
    }
  } catch {
    // ignore
  }
}

const INTERACTIVE =
  'button, a[href], [role="button"], [role="switch"], [role="tab"], [role="radio"], [role="checkbox"], [role="menuitem"], [role="option"], label:has(input), input[type="checkbox"], input[type="radio"], summary'

function kindFor(el: Element): HapticKind | null {
  const tagged = el.closest('[data-haptic]')?.getAttribute('data-haptic')
  if (tagged === 'none') return null
  if (tagged) return tagged as HapticKind
  const role = el.getAttribute('role')
  if (role === 'switch' || role === 'checkbox') return 'toggle'
  if (role === 'tab' || role === 'radio' || role === 'option' || el.hasAttribute('aria-pressed')) return 'select'
  if (el.matches('.text-error, .bg-error, .bg-error-container')) return 'warning'
  if (el.matches('.bg-success, .bg-success-container')) return 'confirm'
  return 'tap'
}

let installed = false

/** One listener for the whole app: every enabled control gets feedback on tap. */
export function installGlobalHaptics(): void {
  if (installed || typeof document === 'undefined') return
  installed = true
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target as Element | null
      const el = target?.closest?.(INTERACTIVE)
      if (!el) return
      if (el.matches(':disabled, [aria-disabled="true"]')) return
      const kind = kindFor(el)
      if (kind) haptic(kind)
    },
    { capture: true, passive: true },
  )
}
