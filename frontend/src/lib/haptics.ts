/**
 * Haptic feedback (short vibrations) so taps feel physical.
 * Shared by both interfaces (the classic one imports it with a relative path).
 *
 * Native app: local `SdfHaptics` plugin (android/.../SdfHapticsPlugin.java)
 * plays the exact strength (amplitude) and duration chosen in the settings;
 * falls back to @capacitor/haptics on an APK that predates the plugin.
 * Web: navigator.vibrate where supported (Android browsers); no-op elsewhere.
 *
 * Every button gets a light tap through one global listener
 * (`installGlobalHaptics`). An element (or an ancestor) can pick another
 * feel with `data-haptic="select|toggle|confirm|success|warning|heavy|none"`
 * and another settings category with `data-haptic-category="…"`;
 * switches, tabs, chips and destructive actions are detected automatically.
 *
 * Each feedback belongs to a category the user can switch off in the
 * settings; a strength and a duration slider shape every vibration.
 */
import { Capacitor, registerPlugin } from '@capacitor/core'
import { Haptics } from '@capacitor/haptics'

export type HapticKind = 'tap' | 'select' | 'toggle' | 'confirm' | 'success' | 'warning' | 'heavy'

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

/** Slider bounds and defaults (strength in %, duration in ms). */
export const HAPTIC_STRENGTH = { min: 10, max: 100, step: 5, default: 70 } as const
export const HAPTIC_DURATION = { min: 30, max: 120, step: 1, default: 40 } as const

export interface HapticSettings {
  hapticsEnabled?: boolean
  /** Strength in % (10–100). */
  hapticStrength?: number
  /** Duration of a simple tap in ms (30–120); other kinds are derived from it.
   *  Below ~30 ms some phones (Samsung Galaxy S) do not vibrate at all. */
  hapticDurationMs?: number
  /** Legacy (v0.2.1) preset, only read to seed the strength. */
  hapticIntensity?: 'light' | 'medium' | 'strong'
  hapticCategories?: Partial<Record<HapticCategory, boolean>>
}

const LEGACY_STRENGTH = { light: 40, medium: 70, strong: 100 } as const

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** Strength (%) from the settings, with the legacy preset as fallback. */
export function hapticStrengthOf(settings: HapticSettings): number {
  const raw =
    settings.hapticStrength ??
    (settings.hapticIntensity ? LEGACY_STRENGTH[settings.hapticIntensity] : HAPTIC_STRENGTH.default)
  return clamp(Math.round(raw), HAPTIC_STRENGTH.min, HAPTIC_STRENGTH.max)
}

export function hapticDurationOf(settings: HapticSettings): number {
  return clamp(
    Math.round(settings.hapticDurationMs ?? HAPTIC_DURATION.default),
    HAPTIC_DURATION.min,
    HAPTIC_DURATION.max,
  )
}

let enabled = true
let strength: number = HAPTIC_STRENGTH.default
let durationMs: number = HAPTIC_DURATION.default
let disabledCategories = new Set<HapticCategory>()
const native = Capacitor.isNativePlatform()

/** Mirrors the "Retours haptiques" settings (master switch, sliders, categories). */
export function syncHapticSettings(settings: HapticSettings): void {
  enabled = settings.hapticsEnabled !== false
  strength = hapticStrengthOf(settings)
  durationMs = hapticDurationOf(settings)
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

/**
 * Shape of each kind relative to the base duration `d`:
 * vibration / pause / vibration… plus a strength factor.
 */
const SHAPES: Record<HapticKind, { pattern: (d: number) => number[]; gain: number }> = {
  tap: { pattern: (d) => [d], gain: 1 },
  select: { pattern: (d) => [d], gain: 0.9 },
  toggle: { pattern: (d) => [d * 1.2], gain: 1 },
  confirm: { pattern: (d) => [d * 1.5], gain: 1.1 },
  heavy: { pattern: (d) => [d * 2], gain: 1.25 },
  success: { pattern: (d) => [d, 60, d * 1.6], gain: 1.1 },
  warning: { pattern: (d) => [d * 1.4, 70, d * 1.4], gain: 1.2 },
}

/** Exposed for tests: the pattern (ms) and amplitude (1–255) of one feedback. */
export function hapticWaveform(
  kind: HapticKind,
  strengthPct: number,
  baseMs: number,
): { pattern: number[]; amplitude: number } {
  const shape = SHAPES[kind]
  const pattern = shape.pattern(baseMs).map((ms, i) => (i % 2 === 0 ? Math.max(3, Math.round(ms)) : ms))
  const amplitude = clamp(Math.round((strengthPct / 100) * shape.gain * 255), 1, 255)
  return { pattern, amplitude }
}

interface SdfHapticsPlugin {
  play(options: { pattern: number[]; amplitude: number }): Promise<void>
}
const SdfHaptics = registerPlugin<SdfHapticsPlugin>('SdfHaptics')

function play(kind: HapticKind, strengthPct: number, baseMs: number): void {
  const { pattern, amplitude } = hapticWaveform(kind, strengthPct, baseMs)
  try {
    if (native) {
      SdfHaptics.play({ pattern, amplitude }).catch(() => {
        // APK built before the SdfHaptics plugin: plain vibration of the same length.
        void Haptics.vibrate({ duration: pattern.reduce((a, b) => a + b, 0) }).catch(() => {})
      })
      return
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      // No amplitude on the web: the strength lengthens or shortens the pulses.
      const scale = 0.5 + strengthPct / 100
      navigator.vibrate(pattern.map((ms, i) => (i % 2 === 0 ? Math.max(3, Math.round(ms * scale)) : ms)))
    }
  } catch {
    // Haptics unavailable: ignore.
  }
}

export function haptic(kind: HapticKind = 'tap', category: HapticCategory = DEFAULT_CATEGORY[kind]): void {
  if (!enabled || disabledCategories.has(category)) return
  play(kind, strength, durationMs)
}

let lastPreviewAt = 0

/**
 * Plays a sample with the given values, ignoring the switches (settings
 * preview). Defaults to a plain tap so the sample feels exactly like a\n * button. Throttled so dragging a slider gives regular ticks.
 */
export function previewHaptic(strengthPct: number, baseMs: number, kind: HapticKind = 'tap'): void {
  const now = Date.now()
  if (now - lastPreviewAt < 90) return
  lastPreviewAt = now
  play(kind, strengthPct, baseMs)
}

/** Long vibration pattern (rest timer finished), even on the web. */
export function hapticAlarm(): void {
  try {
    if (native) {
      SdfHaptics.play({ pattern: [180, 90, 180], amplitude: 255 }).catch(() => {
        void Haptics.vibrate({ duration: 450 }).catch(() => {})
      })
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
      try {
        const target = event.target as Element | null
        const el = target?.closest?.(INTERACTIVE)
        if (!el) return
        if (el.matches(':disabled, [aria-disabled="true"]')) return
        const kind = kindFor(el)
        if (kind) haptic(kind, categoryFor(el, kind))
      } catch {
        // Never break a tap because of haptics.
      }
    },
    { capture: true, passive: true },
  )
}
