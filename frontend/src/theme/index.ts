/**
 * Material 3 Expressive theme: colors (runtime, from a seed), shapes, type
 * scale and motion (official tokens). See theme/m3/theme.css for the Tailwind
 * utilities it exposes.
 */
import {
  applyColorScheme,
  DEFAULT_THEME,
  isHexColor,
  normalizePaletteStyle,
  type ThemeOptions,
} from '@/theme/color'

export * from '@/theme/color'
export { springs, standardSprings, easing } from '@/theme/motion'
export { radius, type ShapeKey } from '@/theme/shape'

export function applyTheme(options: Partial<ThemeOptions>): void {
  applyColorScheme({
    seed: isHexColor(options.seed) ? options.seed : DEFAULT_THEME.seed,
    style: normalizePaletteStyle(options.style),
  })
}

/** Applies the theme saved in the app state (sync, before React renders). */
export function applyStoredTheme(): void {
  let settings: Partial<{ themeSeedColor: string; themePaletteStyle: string }> = {}
  try {
    const raw = localStorage.getItem('sdf_lift_app_state_v2')
    settings = raw ? (JSON.parse(raw)?.settings ?? {}) : {}
  } catch {
    // Corrupted or unavailable storage: default theme.
  }
  applyTheme({
    seed: settings.themeSeedColor,
    style: settings.themePaletteStyle as ThemeOptions['style'],
  })
}
