/**
 * The app ships two interfaces on the same data (same localStorage):
 * - "material": Material 3 Expressive (this app, served at /)
 * - "classic": the original interface, frozen in /classic (built from frontend/classic)
 * The choice is remembered so the app opens on the chosen interface.
 */
export type UiVariant = 'material' | 'classic'

const KEY = 'sdf_lift_ui'
const CLASSIC_PATH = '/classic/index.html'
const MATERIAL_PATH = '/index.html'

export function getUiVariant(): UiVariant {
  try {
    return localStorage.getItem(KEY) === 'classic' ? 'classic' : 'material'
  } catch {
    return 'material'
  }
}

/** Remembers the choice and reloads into that interface. */
export function switchUiVariant(variant: UiVariant): void {
  try {
    localStorage.setItem(KEY, variant)
  } catch {
    // Storage unavailable: switch for this visit only.
  }
  window.location.replace(variant === 'classic' ? CLASSIC_PATH : MATERIAL_PATH)
}

/** Call before rendering: opens the remembered interface if it isn't this one. */
export function redirectToChosenUi(current: UiVariant): boolean {
  if (getUiVariant() === current) return false
  window.location.replace(current === 'material' ? CLASSIC_PATH : MATERIAL_PATH)
  return true
}
