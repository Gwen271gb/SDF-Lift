import { themeColor } from '@/theme/cssColor'

/**
 * Data visualization colors. They read the `--data-color-*` variables, which
 * follow the app palette by default or a custom seed chosen in Settings > Theme
 * (see `applyDataColors`).
 */
const dataColor = (role: 'primary' | 'secondary' | 'tertiary') => `var(--data-color-${role})`

/**
 * Muscle heat ramp: 0 = rest, 4 = most worked. Values are `--data-heat-*` variables
 * (soft or expressive contrast, see `buildMuscleHeat`).
 */
export const MUSCLE_HEAT = [0, 1, 2, 3, 4].map((level) => `var(--data-heat-${level})`) as readonly string[]

export function muscleHeat(level: 0 | 1 | 2 | 3 | 4): string {
  return MUSCLE_HEAT[level]
}

/** Main series, secondary series and comparison colors for charts. */
export const chartColors = {
  primary: dataColor('primary'),
  secondary: dataColor('secondary'),
  tertiary: dataColor('tertiary'),
  comparison: themeColor('on-surface-variant', 0.6),
} as const

/** Distinct accents for groups (supersets…). They stay on the app palette. */
export const accentRoles = [
  themeColor('primary'),
  themeColor('tertiary'),
  themeColor('secondary'),
  themeColor('error'),
] as const
