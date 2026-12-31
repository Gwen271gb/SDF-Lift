/**
 * Material 3 Expressive color system.
 *
 * The whole palette is generated at runtime from a single seed color with
 * Google's material-color-utilities (2025 spec = M3 Expressive) and written as
 * `--md-sys-color-*` CSS variables on <html>. Tailwind exposes them as semantic
 * utilities (`bg-primary`, `text-on-surface`, `bg-surface-container-high`...),
 * see `theme/m3/theme.css`. Nothing in the app references a raw color.
 *
 * The color library is heavy: only import this file from screens loaded on demand.
 * The rest of the app uses `theme/options.ts` and `applyTheme` (theme/index.ts).
 */
import {
  argbFromHex,
  Blend,
  Hct,
  hexFromArgb,
  MaterialDynamicColors as C,
  SchemeExpressive,
  SchemeTonalSpot,
  SchemeVibrant,
  TonalPalette,
  type DynamicColor,
  type DynamicScheme,
} from '@material/material-color-utilities'
import { DEFAULT_THEME, isHexColor, type DataColorOptions, type ThemeOptions } from './options'

function createScheme({ seed, style }: ThemeOptions): DynamicScheme {
  const source = Hct.fromInt(argbFromHex(isHexColor(seed) ? seed : DEFAULT_THEME.seed))
  const isDark = true
  switch (style) {
    case 'tonal':
      return new SchemeTonalSpot(source, isDark, 0, '2025')
    case 'expressive':
      return new SchemeExpressive(source, isDark, 0, '2025')
    default:
      return new SchemeVibrant(source, isDark, 0, '2025')
  }
}

/** Every M3 color role, as `[css-name, dynamic color]`. */
const ROLES: Array<[string, DynamicColor]> = [
  ['background', C.background],
  ['on-background', C.onBackground],
  ['surface', C.surface],
  ['surface-dim', C.surfaceDim],
  ['surface-bright', C.surfaceBright],
  ['surface-container-lowest', C.surfaceContainerLowest],
  ['surface-container-low', C.surfaceContainerLow],
  ['surface-container', C.surfaceContainer],
  ['surface-container-high', C.surfaceContainerHigh],
  ['surface-container-highest', C.surfaceContainerHighest],
  ['surface-variant', C.surfaceVariant],
  ['surface-tint', C.surfaceTint],
  ['on-surface', C.onSurface],
  ['on-surface-variant', C.onSurfaceVariant],
  ['inverse-surface', C.inverseSurface],
  ['inverse-on-surface', C.inverseOnSurface],
  ['inverse-primary', C.inversePrimary],
  ['outline', C.outline],
  ['outline-variant', C.outlineVariant],
  ['shadow', C.shadow],
  ['scrim', C.scrim],
  ['primary', C.primary],
  ['on-primary', C.onPrimary],
  ['primary-container', C.primaryContainer],
  ['on-primary-container', C.onPrimaryContainer],
  ['primary-fixed', C.primaryFixed],
  ['primary-fixed-dim', C.primaryFixedDim],
  ['on-primary-fixed', C.onPrimaryFixed],
  ['on-primary-fixed-variant', C.onPrimaryFixedVariant],
  ['secondary', C.secondary],
  ['on-secondary', C.onSecondary],
  ['secondary-container', C.secondaryContainer],
  ['on-secondary-container', C.onSecondaryContainer],
  ['tertiary', C.tertiary],
  ['on-tertiary', C.onTertiary],
  ['tertiary-container', C.tertiaryContainer],
  ['on-tertiary-container', C.onTertiaryContainer],
  ['error', C.error],
  ['on-error', C.onError],
  ['error-container', C.errorContainer],
  ['on-error-container', C.onErrorContainer],
]

/**
 * Custom colors (M3 "extended colors"): fixed design colors harmonized with the
 * seed so they fit the palette, each with the 4 standard roles.
 */
const CUSTOM_COLORS: Array<[string, string]> = [
  ['success', '#2EBD6B'],
  ['warning', '#F5A524'],
]

function customRoles(name: string, hex: string, seedArgb: number): Record<string, string> {
  const palette = TonalPalette.fromInt(Blend.harmonize(argbFromHex(hex), seedArgb))
  // Dark-theme tones, as in the Material Theme Builder.
  return {
    [name]: hexFromArgb(palette.tone(80)),
    [`on-${name}`]: hexFromArgb(palette.tone(20)),
    [`${name}-container`]: hexFromArgb(palette.tone(30)),
    [`on-${name}-container`]: hexFromArgb(palette.tone(90)),
  }
}

/** All color roles for the given options, keyed by role name (`primary`, `on-surface`...). */
export function buildColorScheme(options: ThemeOptions): Record<string, string> {
  const scheme = createScheme(options)
  const colors: Record<string, string> = {}
  for (const [name, role] of ROLES) colors[name] = hexFromArgb(role.getArgb(scheme))
  const seedArgb = scheme.sourceColorArgb
  for (const [name, hex] of CUSTOM_COLORS) Object.assign(colors, customRoles(name, hex, seedArgb))
  return colors
}

/** Hue of the color the user chose: the custom chart seed, or the app theme seed. */
function dataSeedHue({ mode, seed, themeSeed }: DataColorOptions): number {
  const hex = mode === 'custom' && isHexColor(seed) ? seed : isHexColor(themeSeed) ? themeSeed : DEFAULT_THEME.seed
  return Hct.fromInt(argbFromHex(hex)).hue
}

/** Most chroma the screen can show for a hue at a tone (blues and reds peak darker than greens). */
const maxChroma = (hue: number, tone: number) => Hct.from(hue, 200, tone).chroma

/** Tone between 55 and 72 where the hue is the most saturated: its "pure" vivid version. */
function vividTone(hue: number): number {
  let best = 55
  for (let tone = 55; tone <= 72; tone++) if (maxChroma(hue, tone) > maxChroma(hue, best)) best = tone
  return best
}

/** The fully saturated, vivid version of a hue (clamped to the displayable gamut by HCT). */
function vivid(hue: number): string {
  const tone = vividTone(hue)
  return hexFromArgb(Hct.from(hue, maxChroma(hue, tone), tone).toInt())
}

/**
 * Muscle heat ramp, 0 = rest to 4 = most worked. Soft: the main data color mixed into the
 * surface (30/55/80/100 %). Expressive: from a neutral grey to the vivid chosen color, each
 * level clearly more colored (and a bit lighter) than the previous one.
 */
export function buildMuscleHeat(options: DataColorOptions): string[] {
  if (options.contrast !== 'expressive') {
    const rest = 'var(--md-sys-color-surface-container-highest)'
    const mix = (pct: number) => `color-mix(in oklab, var(--data-color-primary) ${pct}%, ${rest})`
    return [rest, mix(30), mix(55), mix(80), 'var(--data-color-primary)']
  }
  const hue = dataSeedHue(options)
  const restTone = 28
  const topTone = vividTone(hue)
  const ramp = [Hct.from(hue, 2, restTone)]
  for (const share of [0.3, 0.55, 0.8, 1]) {
    const tone = restTone + 8 + (topTone - restTone - 8) * share
    ramp.push(Hct.from(hue, maxChroma(hue, tone) * share, tone))
  }
  return ramp.map((hct) => hexFromArgb(hct.toInt()))
}

/** Data roles written as `--data-color-*` and the app role each one follows in `theme` mode. */
const DATA_ROLES: Array<[string, string]> = [
  ['primary', 'primary'],
  ['secondary', 'tertiary'],
  ['tertiary', 'secondary'],
]

/** `--data-color-*` values: aliases of the app palette, or a palette generated from the custom seed. */
export function buildDataColors(options: DataColorOptions): Record<string, string> {
  const { mode, seed, style, contrast } = options
  const colors: Record<string, string> = {}
  if (contrast === 'expressive') {
    // Main = the vivid chosen color; the other two are neighboring hues, just as vivid, so
    // series are easy to tell apart while staying in the same family.
    const hue = dataSeedHue(options)
    colors.primary = vivid(hue)
    colors.secondary = vivid((hue + 50) % 360)
    colors.tertiary = vivid((hue + 310) % 360)
  } else if (mode === 'custom' && isHexColor(seed)) {
    const scheme = buildColorScheme({ seed, style })
    for (const [name, role] of DATA_ROLES) colors[name] = scheme[role]
  } else {
    for (const [name, role] of DATA_ROLES) colors[name] = `var(--md-sys-color-${role})`
  }
  return colors
}

/** Every CSS variable of the theme: `--md-sys-color-*`, `--data-color-*` and `--data-heat-*`. */
export function buildThemeVars(theme: ThemeOptions, data: DataColorOptions): Record<string, string> {
  const vars: Record<string, string> = {}
  for (const [name, value] of Object.entries(buildColorScheme(theme))) vars[`--md-sys-color-${name}`] = value
  for (const [name, value] of Object.entries(buildDataColors(data))) vars[`--data-color-${name}`] = value
  buildMuscleHeat(data).forEach((value, level) => {
    vars[`--data-heat-${level}`] = value
  })
  return vars
}
