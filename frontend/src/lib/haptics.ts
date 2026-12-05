/**
 * Haptic feedback (short vibrations) so taps feel physical.
 * Shared by both interfaces (the classic one imports it with a relative path).
 *
 * Native app: @capacitor/haptics (Android / iOS haptic engine).
 * Web: navigator.vibrate where supported (Android browsers); no-op elsewhere.
 *
 * Every button gets a light tap through one global listener
 * (`installGlobalHaptics`). An element (or an ancestor) can pick another
 * feel with `data-haptic="select|toggle|confirm|success|warning|heavy|none"`
 * and another settings category with `data-haptic-category="…"`;
 * switches, tabs, chips and destructive actions are detected automatically.
 *
 * Each feedback belongs to a category the user can switch off in the
 * settings, and an overall intensity scales every vibration.
 */
import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'

export type HapticKind = 'tap' | 'select' | 'toggle' | 'confirm' | 'success' | 'warning' | 'heavy'

export type HapticIntensity = 'light' | 'medium' | 'strong'

/** Groups of feedback the user can switch on or off one by one. */
export type HapticCategory =
  | 'buttons'
  | 'navigation'
  | 'toggles'
  | 'setCheck'
  | 'workoutFinish'
  | 'destructive'

export const HAPTIC_CATEGORIES: readonly HapticCategory[] = [
  'buttons',
  'navigation',
  'toggles',
  'setCheck',
  'workoutFinish',
  'destructive',
]

export interface HapticSettings {
  hapticsEnabled?: boolean
  hapticIntensity?: HapticIntensity
  hapticCategories?: Partial<Record<HapticCategory, boolean>>
}

let enabled = true
let intensity: HapticIntensity = 'medium'
let disabledCategories = new Set<HapticCategory>()
const native = Capacitor.isNativePlatform()

/** Mirrors the "Retours haptiques" settings (master switch, intensity, categories). */
export function syncHapticSettings(settings: HapticSettings): void {
  enabled = settings.hapticsEnabled !== false
  intensity = settings.hapticIntensity ?? 'medium'
  disabledCategories = new Set(
    HAPTIC_CATEGORIES.filter((c) => settings.hapticCategories?.[c] === false),
  )
}

/** Whether a category is on in the given settings (all on by default). */
export function isHapticCategoryOn(settings: HapticSettings, category: HapticCategory): boolean {
  return settings.hapticCategories?.[category] !== false
}

const DEFAULT_CATEGORY: Record<HapticKind, HapticCategory> = {
  tap: 'buttons',
  confirm: 'buttons',
  heavy: 'buttons',
  success: 'buttons',
  select: 'navigation',
  toggle: 'toggles',
  warning: 'destructive',
}

const WEB_PATTERNS: Record<HapticKind, number[]> = {
  tap: [8],
  select: [6],
  toggle: [12],
  confirm: [18],
  success: [14, 50, 24],
  warning: [24, 60, 24],
  heavy: [30],
}

const WEB_SCALE: Record<HapticIntensity, number> = { light: 0.5, medium: 1, strong: 1.8 }

/** Base strength of each kind on the native impact scale (0 light, 1 medium, 2 heavy). */
const IMPACT_LEVEL: Partial<Record<HapticKind, number>> = {
  tap: 0,
  select: 0,
  toggle: 1,
  confirm: 1,
  heavy: 2,
}
const IMPACT_STYLES = [ImpactStyle.Light, ImpactStyle.Medium, ImpactStyle.Heavy]
const INTENSITY_SHIFT: Record<HapticIntensity, number> = { light: -1, medium: 0, strong: 1 }

function play(kind: HapticKind, level: HapticIntensity): void {
  try {
    if (native) {
      const base = IMPACT_LEVEL[kind]
      if (base !== undefined) {
        const idx = Math.max(0, Math.min(2, base + INTENSITY_SHIFT[level]))
        void Haptics.impact({ style: IMPACT_STYLES[idx] })
        return
      }
      // success / warning: notification patterns, a plain impact when "light".
      if (level === 'light') {
        void Haptics.impact({ style: ImpactStyle.Light })
        return
      }
      void Haptics.notification({
        type: kind === 'warning' ? NotificationType.Warning : NotificationType.Success,
      })
      if (level === 'strong') {
        window.setTimeout(() => void Haptics.impact({ style: ImpactStyle.Heavy }), 140)
      }
      return
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      const scale = WEB_SCALE[level]
      // Even indexes are vibrations, odd ones are pauses (left untouched).
      navigator.vibrate(
        WEB_PATTERNS[kind].map((ms, i) => (i % 2 === 0 ? Math.max(4, Math.round(ms * scale)) : ms)),
      )
    }
  } catch {
    // Haptics unavailable: ignore.
  }
}

export function haptic(kind: HapticKind = 'tap', category: HapticCategory = DEFAULT_CATEGORY[kind]): void {
  if (!enabled || disabledCategories.has(category)) return
  play(kind, intensity)
}

/** Plays a sample at the given intensity, ignoring the switches (settings preview). */
export function previewHaptic(level: HapticIntensity, kind: HapticKind = 'confirm'): void {
  play(kind, level)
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
  if (el.matches('.text-error, .bg-error, .bg-error-container, .bg-rose-500, .text-rose-400')) return 'warning'
  if (el.matches('.bg-success, .bg-success-container')) return 'confirm'
  return 'tap'
}

function categoryFor(el: Element, kind: HapticKind): HapticCategory {
  const tagged = el.closest('[data-haptic-category]')?.getAttribute('data-haptic-category')
  return (tagged as HapticCategory | null) ?? DEFAULT_CATEGORY[kind]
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
      if (kind) haptic(kind, categoryFor(el, kind))
    },
    { capture: true, passive: true },
  )
}
