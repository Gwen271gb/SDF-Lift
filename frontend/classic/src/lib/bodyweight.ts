import type { BodyweightEntry } from '@/types/workout'

/** Insert or replace the entry for `date` (one per day); result sorted by date asc. */
export function upsertBodyweightEntry(
  log: BodyweightEntry[],
  kg: number,
  date: string,
): BodyweightEntry[] {
  return [...log.filter((e) => e.date !== date), { date, kg }].sort((a, b) =>
    a.date.localeCompare(b.date),
  )
}

export function removeBodyweightEntry(
  log: BodyweightEntry[],
  date: string,
): BodyweightEntry[] {
  return log.filter((e) => e.date !== date)
}

/** Validates/normalizes a persisted log (drops malformed rows). */
export function sanitizeBodyweightLog(raw: unknown): BodyweightEntry[] {
  if (!Array.isArray(raw)) return []
  const valid = raw.filter(
    (e): e is BodyweightEntry =>
      !!e &&
      typeof e.date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(e.date) &&
      typeof e.kg === 'number' &&
      Number.isFinite(e.kg),
  )
  return valid.reduce<BodyweightEntry[]>(
    (acc, e) => upsertBodyweightEntry(acc, e.kg, e.date),
    [],
  )
}

export function latestBodyweightKg(
  log: BodyweightEntry[],
  fallback: number,
): number {
  return log.length > 0 ? log[log.length - 1].kg : fallback
}
