import { themeColor } from '@/theme/cssColor'

/**
 * Data visualization colors derived from the Material color scheme, so charts
 * and the muscle map follow the user's seed color.
 */
const mixPrimary = (pct: number) =>
  `color-mix(in oklab, var(--md-sys-color-primary) ${pct}%, var(--md-sys-color-surface-container-highest))`

/** Muscle heat ramp: 0 = rest, 4 = most worked. */
export const MUSCLE_HEAT = [
  themeColor('surface-container-highest'),
  mixPrimary(30),
  mixPrimary(55),
  mixPrimary(80),
  themeColor('primary'),
] as const

export function muscleHeat(level: 0 | 1 | 2 | 3 | 4): string {
  return MUSCLE_HEAT[level]
}

/** Main series, secondary series and comparison colors for charts. */
export const chartColors = {
  primary: themeColor('primary'),
  secondary: themeColor('tertiary'),
  tertiary: themeColor('secondary'),
  comparison: themeColor('on-surface-variant', 0.6),
} as const

/** Distinct accents for groups (supersets…). */
export const accentRoles = [
  themeColor('primary'),
  themeColor('tertiary'),
  themeColor('secondary'),
  themeColor('error'),
] as const
