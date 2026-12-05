import { computeAllPrHits, computeWorkoutTotals } from '@/lib/statsEngine'
import type { AppSettings, LoggedWorkout } from '@/types/workout'

type WeekStart = AppSettings['weekStartsOn']

/** Local `YYYY-MM-DD` key (same convention as `startedAt.slice(0, 10)`). */
export function toDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Parses a `YYYY-MM-DD` key as a LOCAL date (avoids UTC shifts of `new Date(key)`). */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function getWeekStart(date: Date, weekStartsOn: WeekStart): Date {
  const offset = weekStartsOn === 'sunday' ? date.getDay() : (date.getDay() + 6) % 7
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - offset)
}

export function shiftWeekKey(weekKey: string, deltaWeeks: number): string {
  const d = fromDateKey(weekKey)
  return toDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + deltaWeeks * 7))
}

export interface WeekSummary {
  weekKey: string
  start: Date
  end: Date
  /** Only the trained days, chronological (several sessions per day are kept). */
  workouts: LoggedWorkout[]
  sets: number
  liftedKg: number
}

export function computeWeekSummary(
  logs: LoggedWorkout[],
  weekKey: string,
): WeekSummary {
  const start = fromDateKey(weekKey)
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6)
  const endKey = toDateKey(end)

  const workouts = logs
    .filter((w) => {
      const key = w.startedAt.slice(0, 10)
      return key >= weekKey && key <= endKey
    })
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))

  let sets = 0
  let liftedKg = 0
  for (const w of workouts) {
    const totals = computeWorkoutTotals(w)
    sets += totals.sets
    liftedKg += totals.liftedKg
  }

  return { weekKey, start, end, workouts, sets, liftedKg }
}

/** IDs of workouts where at least one real PR was hit (first-ever baselines excluded). */
export function computePrWorkoutIds(logs: LoggedWorkout[]): Set<string> {
  return new Set(
    computeAllPrHits(logs)
      .filter((hit) => !hit.isBaseline)
      .map((hit) => hit.workoutId),
  )
}

/** Monthly ring target derived from the weekly goal (e.g. 4/week → 17 in a 30-day month). */
export function monthlyTargetFromWeeklyGoal(
  weeklyGoal: number,
  year: number,
  monthIndex: number,
): number {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  return Math.max(1, Math.round((weeklyGoal * daysInMonth) / 7))
}
