/** Theme choices (seed colors, styles) and their validation, without the color library. */

/** How colorful the generated palette is (M3 scheme variants). */
export type PaletteStyle = 'tonal' | 'vibrant' | 'expressive'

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
  return value === 'tonal' || value === 'vibrant' || value === 'expressive'
    ? value
    : DEFAULT_THEME.style
}

/** Charts and muscle map: follow the app palette, or use their own seed color. */
export type DataColorMode = 'theme' | 'custom'

/**
 * Contrast of charts and muscle map. `soft` (default) blends gently into the surfaces;
 * `expressive` boosts chroma and spreads the muscle heat ramp so levels stand apart.
 */
export type DataContrast = 'soft' | 'expressive'

export interface DataColorOptions {
  mode: DataColorMode
  /** Seed of the chart palette in `custom` mode. */
  seed: string
  /** Palette style, shared with the app theme. */
  style: PaletteStyle
  /** Defaults to `soft`. */
  contrast?: DataContrast
  /** App theme seed: source of the `expressive` colors in `theme` mode. */
  themeSeed?: string
}
