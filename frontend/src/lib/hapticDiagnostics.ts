/**
 * Haptic diagnostic (Settings > Haptic feedback > Diagnostic).
 * Each test plays one vibration through a different Android API so the
 * user can tell which ones their phone actually renders.
 * Shared by both interfaces (classic imports it with a relative path).
 */
import { Capacitor, registerPlugin } from '@capacitor/core'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'

interface SdfHapticsDiagnostics {
  info(): Promise<{
    manufacturer: string
    model: string
    sdk: number
    hasVibrator: boolean
    amplitudeControl: boolean
    primitiveClick: boolean
  }>
  test(options: { method: string; ms: number; amplitude: number }): Promise<{ performed?: boolean }>
}

const SdfHaptics = registerPlugin<SdfHapticsDiagnostics>('SdfHaptics')

export const isNativeHaptics = Capacitor.isNativePlatform()

export interface HapticDiagnosticTest {
  id: string
  /** Short code shown to the user so they can report it ("A3"). */
  code: string
  fr: string
  en: string
  run: () => Promise<string | void>
}

const native = (method: string, ms = 40, amplitude = 200) => async () => {
  const res = await SdfHaptics.test({ method, ms, amplitude })
  if (res && res.performed === false) return 'performHapticFeedback = false'
}

export const HAPTIC_DIAGNOSTIC_TESTS: HapticDiagnosticTest[] = [
  { code: 'A1', id: 'oneshot-20', fr: 'Vibreur simple 20 ms', en: 'One-shot 20 ms', run: native('oneshot', 20) },
  { code: 'A2', id: 'oneshot-40', fr: 'Vibreur simple 40 ms', en: 'One-shot 40 ms', run: native('oneshot', 40) },
  { code: 'A3', id: 'oneshot-80', fr: 'Vibreur simple 80 ms', en: 'One-shot 80 ms', run: native('oneshot', 80) },
  { code: 'A4', id: 'oneshot-default', fr: 'Vibreur simple 40 ms, puissance système', en: 'One-shot 40 ms, system strength', run: native('oneshot-default', 40) },
  { code: 'B1', id: 'waveform-1', fr: 'Forme d’onde, 1 impulsion 20 ms', en: 'Waveform, 1 pulse 20 ms', run: native('waveform-1', 20) },
  { code: 'B2', id: 'waveform-2', fr: 'Forme d’onde, 2 impulsions (comme une série)', en: 'Waveform, 2 pulses (like a set)', run: native('waveform-2', 20) },
  { code: 'C1', id: 'predefined-click', fr: 'Effet prédéfini « clic »', en: 'Predefined click', run: native('predefined-click') },
  { code: 'C2', id: 'predefined-heavy', fr: 'Effet prédéfini « clic fort »', en: 'Predefined heavy click', run: native('predefined-heavy') },
  { code: 'C3', id: 'primitive-click', fr: 'Primitive « clic » (Android 11+)', en: 'Click primitive (Android 11+)', run: native('primitive-click') },
  { code: 'D1', id: 'view-virtual-key', fr: 'Retour tactile système (touche)', en: 'System touch feedback (key)', run: native('view-virtual-key') },
  { code: 'D2', id: 'view-confirm', fr: 'Retour tactile système (confirmer)', en: 'System touch feedback (confirm)', run: native('view-confirm') },
  { code: 'D3', id: 'view-long-press', fr: 'Retour tactile système (appui long)', en: 'System touch feedback (long press)', run: native('view-long-press') },
  { code: 'E1', id: 'oneshot-touch', fr: 'Vibreur 40 ms, usage « toucher »', en: 'One-shot 40 ms, touch usage', run: native('oneshot-touch', 40) },
  { code: 'E2', id: 'oneshot-media', fr: 'Vibreur 40 ms, usage « média »', en: 'One-shot 40 ms, media usage', run: native('oneshot-media', 40) },
  { code: 'E3', id: 'oneshot-alarm', fr: 'Vibreur 40 ms, usage « alarme »', en: 'One-shot 40 ms, alarm usage', run: native('oneshot-alarm', 40) },
  { code: 'F1', id: 'cap-light', fr: 'Capacitor impact léger', en: 'Capacitor light impact', run: () => Haptics.impact({ style: ImpactStyle.Light }) },
  { code: 'F2', id: 'cap-medium', fr: 'Capacitor impact moyen (ancien « Tester »)', en: 'Capacitor medium impact (old "Test")', run: () => Haptics.impact({ style: ImpactStyle.Medium }) },
  { code: 'F3', id: 'cap-success', fr: 'Capacitor notification succès', en: 'Capacitor success notification', run: () => Haptics.notification({ type: NotificationType.Success }) },
  { code: 'F4', id: 'cap-vibrate', fr: 'Capacitor vibrate 300 ms', en: 'Capacitor vibrate 300 ms', run: () => Haptics.vibrate({ duration: 300 }) },
]

/** One line describing the phone, e.g. "samsung SM-S921B · Android API 35 · amplitude ✓". */
export async function hapticDeviceSummary(): Promise<string> {
  if (!isNativeHaptics) return 'Web'
  try {
    const i = await SdfHaptics.info()
    return `${i.manufacturer} ${i.model} · API ${i.sdk} · vibreur ${i.hasVibrator ? '✓' : '✗'} · amplitude ${i.amplitudeControl ? '✓' : '✗'} · primitives ${i.primitiveClick ? '✓' : '✗'}`
  } catch (e) {
    return `info indisponible (${e instanceof Error ? e.message : String(e)})`
  }
}

/** Runs a test; resolves with an error/warning message or null when the call succeeded. */
export async function runHapticDiagnostic(test: HapticDiagnosticTest): Promise<string | null> {
  try {
    const note = await test.run()
    return note ?? null
  } catch (e) {
    return e instanceof Error ? e.message : String(e)
  }
}
