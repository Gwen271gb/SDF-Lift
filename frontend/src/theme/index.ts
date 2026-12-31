/**
 * Material 3 Expressive theme: colors (runtime, from a seed), shapes, type
 * scale and motion (official tokens). See theme/m3/theme.css for the Tailwind
 * utilities it exposes.
 */
import { APP_VERSION } from '@/theme/version'
import {
  DEFAULT_THEME,
  isHexColor,
  normalizePaletteStyle,
  type DataColorMode,
  type DataColorOptions,
  type DataContrast,
  type ThemeOptions,
} from '@/theme/options'

export * from '@/theme/options'
export { springs, standardSprings, easing } from '@/theme/motion'
export { radius, type ShapeKey } from '@/theme/shape'

export interface AppThemeOptions extends Partial<ThemeOptions> {
  dataColorMode?: DataColorMode
  dataColorSeed?: string
  dataColorContrast?: DataContrast
}

const CACHE_KEY = 'sdf_lift_theme_vars_v1'
/** Computed palette of the last theme, so the color library is only loaded when the theme changes. */
interface ThemeCache {
  key: string
  vars: Record<string, string>
}

function readCache(key: string): Record<string, string> | null {
  if (import.meta.env.DEV) return null // color.ts may have just been edited
  try {
    const cache = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as ThemeCache | null
    return cache?.key === key && typeof cache.vars === 'object' ? cache.vars : null
  } catch {
    return null
  }
}

function writeVars(vars: Record<string, string>): void {
  const root = document.documentElement
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', vars['--md-sys-color-surface'])
}

let wantedKey: string | null = null
let appliedKey: string | null = null

/** Resolves once the palette is on the page: at once when it is the one computed last. */
export async function applyTheme(options: AppThemeOptions): Promise<void> {
  const style = normalizePaletteStyle(options.style)
  const seed = isHexColor(options.seed) ? options.seed : DEFAULT_THEME.seed
  const data: DataColorOptions = {
    mode: options.dataColorMode === 'custom' ? 'custom' : 'theme',
    seed: options.dataColorSeed ?? '',
    style,
    contrast: options.dataColorContrast === 'expressive' ? 'expressive' : 'soft',
    themeSeed: seed,
  }
  const key = JSON.stringify([APP_VERSION, seed, data])
  wantedKey = key
  if (key === appliedKey) return
  let vars = readCache(key)
  if (vars === null) {
    const { buildThemeVars } = await import('@/theme/color')
    if (wantedKey !== key) return // another theme was chosen meanwhile
    vars = buildThemeVars({ seed, style }, data)
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ key, vars } satisfies ThemeCache))
    } catch {
      // Storage full: computed again next time.
    }
  }
  writeVars(vars)
  appliedKey = key
}

/** Applies the theme saved in the app state (awaited before React renders). */
export function applyStoredTheme(): Promise<void> {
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
  return applyTheme({
    seed: settings.themeSeedColor,
    style: settings.themePaletteStyle as ThemeOptions['style'],
    dataColorMode: settings.dataColorMode as DataColorMode,
    dataColorSeed: settings.dataColorSeed,
    dataColorContrast: settings.dataColorContrast as DataContrast,
  })
}
