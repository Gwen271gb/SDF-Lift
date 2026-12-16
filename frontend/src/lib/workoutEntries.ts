/**
 * The same exercise can appear several times in a workout (e.g. lateral raises,
 * triceps, lateral raises again). An exercise id is then not enough to tell the
 * entries apart:
 * - in the running workout, each entry has its own `key` (entries started before
 *   it existed fall back on their exercise id, still unique for them);
 * - in stats, all the entries of an exercise in a workout count as one.
 *
 * Relative imports only (may be used by the classic interface).
 */

interface KeyedEntry {
  exerciseId: string
  key?: string
}

/** Identifies an entry of the running workout. */
export function entryKey(entry: KeyedEntry): string {
  return entry.key ?? entry.exerciseId
}

export function newEntryKey(exerciseId: string): string {
  return `${exerciseId}~${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

/** Unique id for a draft set (two entries of one exercise must not share set ids). */
export function newSetId(prefix: string, exerciseId: string, idx: number): string {
  return `${prefix}-${exerciseId}-${idx}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

/**
 * One entry per exercise, at the place of its first appearance, with the sets of
 * all its appearances in order.
 */
export function mergeEntriesByExercise<T extends { exerciseId: string; sets: readonly unknown[] }>(
  entries: readonly T[],
): T[] {
  const byId = new Map<string, T>()
  for (const e of entries) {
    const prev = byId.get(e.exerciseId)
    byId.set(e.exerciseId, prev ? { ...prev, sets: [...prev.sets, ...e.sets] } : e)
  }
  return [...byId.values()]
}

/** All the sets of an exercise in a workout, as one entry (undefined if absent). */
export function findExerciseEntry<T extends { exerciseId: string; sets: readonly unknown[] }>(
  entries: readonly T[],
  exerciseId: string,
): T | undefined {
  let found: T | undefined
  for (const e of entries) {
    if (e.exerciseId !== exerciseId) continue
    found = found ? { ...found, sets: [...found.sets, ...e.sets] } : e
  }
  return found
}
