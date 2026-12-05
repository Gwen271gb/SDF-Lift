/**
 * Material 3 Expressive color system.
 *
 * The whole palette is generated at runtime from a single seed color with
 * Google's material-color-utilities (2025 spec = M3 Expressive) and written as
 * `--md-sys-color-*` CSS variables on <html>. Tailwind exposes them as semantic
 * utilities (`bg-primary`, `text-on-surface`, `bg-surface-container-high`...),
 * see `theme/m3/theme.css`. Nothing in the app references a raw color.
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

/** How colorful the generated palette is (M3 scheme variants). */
export type PaletteStyle = 'tonal' | 'vibrant' | 'expressive' | 'classic'

export interface ThemeOptions {
  /** Seed color `#RRGGBB` the whole palette is derived from. */
  seed: string
  style: PaletteStyle
}

export const DEFAULT_THEME: ThemeOptions = { seed: '#7C5CFF', style: 'vibrant' }

export interface SeedPreset {
  hex: string
  label: string
  labelEn: string
}

/** Curated seeds that produce good-looking dark schemes. */
export const SEED_PRESETS: SeedPreset[] = [
  { hex: '#7C5CFF', label: 'Violet', labelEn: 'Violet' },
  { hex: '#2F6BFF', label: 'Bleu', labelEn: 'Blue' },
  { hex: '#00A3C4', label: 'Lagon', labelEn: 'Lagoon' },
  { hex: '#1FA463', label: 'Émeraude', labelEn: 'Emerald' },
  { hex: '#9BBF00', label: 'Citron vert', labelEn: 'Lime' },
  { hex: '#F2A900', label: 'Ambre', labelEn: 'Amber' },
  { hex: '#FF6A3D', label: 'Corail', labelEn: 'Coral' },
  { hex: '#E5383B', label: 'Rouge', labelEn: 'Red' },
  { hex: '#E0407B', label: 'Framboise', labelEn: 'Raspberry' },
  { hex: '#8E8E93', label: 'Graphite', labelEn: 'Graphite' },
]

const HEX_RE = /^#[0-9a-fA-F]{6}$/

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_RE.test(value)
}

export function normalizePaletteStyle(value: unknown): PaletteStyle {
  return value === 'tonal' || value === 'vibrant' || value === 'expressive' || value === 'classic'
    ? value
    : DEFAULT_THEME.style
}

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

/**
 * "Classic" theme: the app's original look (pure black, neutral grey surfaces,
 * white accents, cyan highlights), expressed as M3 roles so every screen works.
 */
const CLASSIC_OVERRIDES: Record<string, string> = {
  background: '#000000',
  'on-background': '#ffffff',
  surface: '#000000',
  'surface-dim': '#000000',
  'surface-bright': '#2a2a30',
  'surface-container-lowest': '#0c0c0f',
  'surface-container-low': '#101013',
  'surface-container': '#151518',
  'surface-container-high': '#1b1b20',
  'surface-container-highest': '#26262c',
  'surface-variant': '#26262c',
  'surface-tint': '#ffffff',
  'on-surface': '#ffffff',
  'on-surface-variant': '#a1a1aa',
  'inverse-surface': '#f4f4f5',
  'inverse-on-surface': '#18181b',
  'inverse-primary': '#18181b',
  outline: '#62626b',
  'outline-variant': '#2e2e35',
  primary: '#ffffff',
  'on-primary': '#000000',
  'primary-container': '#2e2e35',
  'on-primary-container': '#ffffff',
  secondary: '#d4d4d8',
  'on-secondary': '#18181b',
  'secondary-container': '#232329',
  'on-secondary-container': '#f4f4f5',
  tertiary: '#38bdf8',
  'on-tertiary': '#00283b',
  'tertiary-container': '#0b3b55',
  'on-tertiary-container': '#d6f0ff',
}

/** All color roles for the given options, keyed by role name (`primary`, `on-surface`...). */
export function buildColorScheme(options: ThemeOptions): Record<string, string> {
  if (options.style === 'classic') {
    const base = buildColorScheme({ seed: '#8E8E93', style: 'tonal' })
    return { ...base, ...CLASSIC_OVERRIDES }
  }
  const scheme = createScheme(options)
  const colors: Record<string, string> = {}
  for (const [name, role] of ROLES) colors[name] = hexFromArgb(role.getArgb(scheme))
  const seedArgb = scheme.sourceColorArgb
  for (const [name, hex] of CUSTOM_COLORS) Object.assign(colors, customRoles(name, hex, seedArgb))
  return colors
}

/** Writes the scheme as `--md-sys-color-*` variables and updates the browser chrome color. */
export function applyColorScheme(
  options: ThemeOptions,
  root: HTMLElement = document.documentElement,
): Record<string, string> {
  const colors = buildColorScheme(options)
  for (const [name, value] of Object.entries(colors)) {
    root.style.setProperty(`--md-sys-color-${name}`, value)
  }
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', colors['surface'])
  return colors
}
