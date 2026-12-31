/**
 * Workouts in date order, sorted once per list: every statistic used to copy the
 * history, parse its dates and sort it again. Lists in the app state are never
 * mutated (a change makes a new array), so the array itself is the cache key.
 *
 * Shared by both interfaces: relative imports only.
 */
interface Dated {
  startedAt: string
}

const times = new WeakMap<Dated, { iso: string; ms: number }>()
const ascending = new WeakMap<readonly Dated[], readonly Dated[]>()
const descending = new WeakMap<readonly Dated[], readonly Dated[]>()

/** Start of a workout in ms (parsed once per workout). */
export function workoutTimeMs(log: Dated): number {
  const known = times.get(log)
  if (known && known.iso === log.startedAt) return known.ms
  const ms = new Date(log.startedAt).getTime()
  times.set(log, { iso: log.startedAt, ms })
  return ms
}

/** Oldest first. Do not mutate the result. */
export function oldestFirst<T extends Dated>(logs: readonly T[]): readonly T[] {
  let sorted = ascending.get(logs) as readonly T[] | undefined
  if (!sorted) {
    sorted = [...logs].sort((a, b) => workoutTimeMs(a) - workoutTimeMs(b))
    ascending.set(logs, sorted)
  }
  return sorted
}

/** Newest first. Do not mutate the result. */
export function newestFirst<T extends Dated>(logs: readonly T[]): readonly T[] {
  let sorted = descending.get(logs) as readonly T[] | undefined
  if (!sorted) {
    sorted = [...logs].sort((a, b) => workoutTimeMs(b) - workoutTimeMs(a))
    descending.set(logs, sorted)
  }
  return sorted
}

const formatters = new Map<string, Intl.DateTimeFormat>()

/** Same text as date.toLocaleDateString(locale, options), without rebuilding the formatter. */
export function formatDate(date: Date, locale: string, options: Intl.DateTimeFormatOptions): string {
  if (Number.isNaN(date.getTime())) return date.toLocaleDateString(locale, options)
  const key = `${locale}|${JSON.stringify(options)}`
  let formatter = formatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options)
    formatters.set(key, formatter)
  }
  return formatter.format(date)
}
