// Shared by both themes (classic imports it relatively): no `@/` imports here.
import { toLocalIso } from './clock'

/** Above this, saving asks for a confirmation (a forgotten timer, most likely). */
export const LONG_WORKOUT_MINUTES = 6 * 60

/**
 * Check-in of the finish page, continuous 0 (poor / deficit) … 100 (good / surplus).
 * Each value only when its slider was moved; stats can bucket it later (10 or 20 steps).
 */
export interface WorkoutCheckIn {
  feeling?: number
  sleep?: number
  calories?: number
}

export type CheckInKey = keyof WorkoutCheckIn

export const CHECK_IN_MIN = 0
export const CHECK_IN_MAX = 100
export const CHECK_IN_MID = 50

/** Labels of the three marks of each slider (low, middle, high). */
export const CHECK_IN_SCALES: Array<{
  key: CheckInKey
  label: [fr: string, en: string]
  marks: Array<[fr: string, en: string]>
}> = [
  { key: 'feeling', label: ['Ressenti', 'Feeling'], marks: [['Mauvais', 'Poor'], ['Normal', 'Normal'], ['Bon', 'Good']] },
  { key: 'sleep', label: ['Qualité du sommeil', 'Quality of sleep'], marks: [['Mauvaise', 'Poor'], ['Normale', 'Normal'], ['Bonne', 'Good']] },
  {
    key: 'calories',
    label: ['Apport calorique', 'Calorie intake'],
    marks: [['Déficit', 'Deficit'], ['Équilibre', 'Balance'], ['Surplus', 'Surplus']],
  },
]

/** `YYYY-MM-DD` and `HH:MM` of a local ISO timestamp. */
export function splitLocalIso(iso: string): { date: string; time: string } {
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) || '12:00' }
}

/** Local ISO timestamp (no time zone) from a date and a time field. */
export function joinLocalIso(date: string, time: string): string {
  return `${date}T${time || '00:00'}:00`
}

/** Start and end shown when the finish page opens. */
export function initialFinishTimes(
  startedAtIso: string,
  durationSeconds: number,
): { startIso: string; endIso: string } {
  const start = new Date(startedAtIso)
  if (Number.isNaN(start.getTime())) {
    const now = new Date()
    return { startIso: toLocalIso(new Date(now.getTime() - durationSeconds * 1000)), endIso: toLocalIso(now) }
  }
  // Minute precision; end = start + time actually trained (pauses not counted),
  // at least one minute so the page opens valid.
  start.setSeconds(0, 0)
  const minutes = Math.max(1, Math.round(Math.max(0, durationSeconds) / 60))
  const end = new Date(start.getTime() + minutes * 60_000)
  return { startIso: toLocalIso(start), endIso: toLocalIso(end) }
}

export interface FinishTimesCheck {
  /** Whole minutes between start and end (can be ≤ 0 when invalid). */
  minutes: number
  /** End is at least one minute after start. */
  valid: boolean
  /** Longer than LONG_WORKOUT_MINUTES: ask before saving. */
  long: boolean
}

export function checkFinishTimes(startIso: string, endIso: string): FinishTimesCheck {
  const start = new Date(startIso).getTime()
  const end = new Date(endIso).getTime()
  if (Number.isNaN(start) || Number.isNaN(end)) return { minutes: 0, valid: false, long: false }
  const minutes = Math.round((end - start) / 60000)
  return { minutes, valid: minutes >= 1, long: minutes > LONG_WORKOUT_MINUTES }
}

/** "52 min", "1 h 05", "-3 min". */
export function formatFinishDuration(minutes: number): string {
  if (Math.abs(minutes) < 60) return `${minutes} min`
  const sign = minutes < 0 ? '-' : ''
  const abs = Math.abs(minutes)
  return `${sign}${Math.floor(abs / 60)} h ${String(abs % 60).padStart(2, '0')}`
}

/** Drops the sliders that were never moved; `undefined` when none was. */
export function cleanCheckIn(checkIn: WorkoutCheckIn): WorkoutCheckIn | undefined {
  const out: WorkoutCheckIn = {}
  for (const { key } of CHECK_IN_SCALES) {
    const v = checkIn[key]
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[key] = Math.min(CHECK_IN_MAX, Math.max(CHECK_IN_MIN, Math.round(v)))
    }
  }
  return Object.keys(out).length > 0 ? out : undefined
}

/** Nearest mark of a slider value (thirds of the track). */
export function checkInMark(key: CheckInKey, value: number, lang: 'fr' | 'en'): string {
  const scale = CHECK_IN_SCALES.find((s) => s.key === key)
  if (!scale) return ''
  const idx = value < 100 / 3 ? 0 : value > 200 / 3 ? 2 : 1
  const mark = scale.marks[idx]
  return lang === 'en' ? mark[1] : mark[0]
}
