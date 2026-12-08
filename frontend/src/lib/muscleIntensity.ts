// Shared by both themes (classic imports it relatively): no `@/` imports here.

/**
 * Colour level (0 rest … 4 intense) of a muscle on the body maps, from its
 * effective sets: primary sets + secondary sets × the "secondary muscles"
 * weight of the settings (0.5 by default). A muscle only helping in an
 * exercise counts, but much less than the one doing the work.
 */
export type MuscleScope = 'day' | 'week'
export type MuscleLevel = 0 | 1 | 2 | 3 | 4

/** Upper bound (inclusive) of levels 1, 2 and 3; above the last one = intense. */
export const MUSCLE_LEVEL_BOUNDS: Record<MuscleScope, [number, number, number]> = {
  // One workout: 1–3 sets is a touch, 10+ effective sets is a full session for that muscle.
  day: [3, 6, 9],
  // 7 days: ~10–20 weekly sets is the usual hypertrophy range.
  week: [5, 11, 17],
}

export function effectiveSets(primarySets: number, secondarySets: number, secondaryWeight: number): number {
  return Math.round((primarySets + secondarySets * secondaryWeight) * 10) / 10
}

export function muscleIntensityLevel(sets: number, scope: MuscleScope): MuscleLevel {
  if (!(sets > 0)) return 0
  const [a, b, c] = MUSCLE_LEVEL_BOUNDS[scope]
  if (sets <= a) return 1
  if (sets <= b) return 2
  if (sets <= c) return 3
  return 4
}

/** Legend of a level, e.g. "≤ 3 séries", "4–6 séries", "10+ séries". */
export function muscleLevelRange(level: MuscleLevel, scope: MuscleScope, lang: 'fr' | 'en'): string {
  const unit = lang === 'en' ? 'sets' : 'séries'
  if (level === 0) return `0 ${unit}`
  const [a, b, c] = MUSCLE_LEVEL_BOUNDS[scope]
  if (level === 1) return `≤ ${a} ${unit}`
  if (level === 2) return `${a + 1}–${b} ${unit}`
  if (level === 3) return `${b + 1}–${c} ${unit}`
  return `${c + 1}+ ${unit}`
}

/** "21,5" / "21.5" */
export function formatSets(sets: number, lang: 'fr' | 'en'): string {
  const s = String(Math.round(sets * 10) / 10)
  return lang === 'en' ? s : s.replace('.', ',')
}
