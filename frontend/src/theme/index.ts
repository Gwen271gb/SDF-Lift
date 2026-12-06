/**
 * Material 3 Expressive theme: colors (runtime, from a seed), shapes, type
 * scale and motion (official tokens). See theme/m3/theme.css for the Tailwind
 * utilities it exposes.
 */
import {
  applyColorScheme,
  applyDataColors,
  DEFAULT_THEME,
  isHexColor,
  normalizePaletteStyle,
  type DataColorMode,
  type DataContrast,
  type ThemeOptions,
} from '@/theme/color'

export * from '@/theme/color'
export { springs, standardSprings, easing } from '@/theme/motion'
export { radius, type ShapeKey } from '@/theme/shape'

export interface AppThemeOptions extends Partial<ThemeOptions> {
  dataColorMode?: DataColorMode
  dataColorSeed?: string
  dataColorContrast?: DataContrast
}

export function applyTheme(options: AppThemeOptions): void {
  const style = normalizePaletteStyle(options.style)
  const seed = isHexColor(options.seed) ? options.seed : DEFAULT_THEME.seed
  applyColorScheme({ seed, style })
  applyDataColors({
    mode: options.dataColorMode === 'custom' ? 'custom' : 'theme',
    seed: options.dataColorSeed ?? '',
    style,
    contrast: options.dataColorContrast === 'expressive' ? 'expressive' : 'soft',
    themeSeed: seed,
  })
}

/** Applies the theme saved in the app state (sync, before React renders). */
export function applyStoredTheme(): void {
  let settings: Partial<{
    themeSeedColor: string
    themePaletteStyle: string
    dataColorMode: string
    dataColorSeed: string
    dataColorContrast: string
  }> = {}
  try {
    const raw = localStorage.getItem('sdf_lift_app_state_v2')
    settings = raw ? (JSON.parse(raw)?.settings ?? {}) : {}
  } catch {
    // Corrupted or unavailable storage: default theme.
  }
  applyTheme({
    seed: settings.themeSeedColor,
    style: settings.themePaletteStyle as ThemeOptions['style'],
    dataColorMode: settings.dataColorMode as DataColorMode,
    dataColorSeed: settings.dataColorSeed,
    dataColorContrast: settings.dataColorContrast as DataContrast,
  })
}
