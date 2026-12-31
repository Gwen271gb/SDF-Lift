/**
 * The next set to do in a workout, for the notification's "Validate set"
 * button. Shared by both interfaces (the classic one imports it with a
 * relative path), so it must not use the `@/` alias.
 *
 * Order: exercises one after the other; inside a superset, rounds alternate
 * between the exercises of the group (A1, B1, A2, B2…), like at the gym.
 */

export interface NextSetEntry {
  exerciseId: string
  /** Entry of the running workout (see workoutEntries.entryKey). */
  key?: string
  supersetId?: string
  sets: Array<{ id: string; completed: boolean; weightKg: number; reps: number }>
}

export interface NextSet {
  exerciseId: string
  /** Entry holding the set (the same exercise can appear twice). */
  entryKey: string
  setId: string
  /** 1-based position of the set in its exercise. */
  setNumber: number
  setCount: number
  weightKg: number
  reps: number
}

export function findNextSet(entries: NextSetEntry[]): NextSet | null {
  let i = 0
  while (i < entries.length) {
    const id = entries[i].supersetId
    let j = i
    while (id && j + 1 < entries.length && entries[j + 1].supersetId === id) j += 1
    const group = entries.slice(i, j + 1)
    const rounds = Math.max(0, ...group.map((e) => e.sets.length))
    for (let r = 0; r < rounds; r += 1) {
      for (const e of group) {
        const s = e.sets[r]
        if (s && !s.completed) {
          return {
            exerciseId: e.exerciseId,
            entryKey: e.key ?? e.exerciseId,
            setId: s.id,
            setNumber: r + 1,
            setCount: e.sets.length,
            weightKg: s.weightKg,
            reps: s.reps,
          }
        }
      }
    }
    i = j + 1
  }
  return null
}

/** A set can be validated from the notification only when it has reps. */
export function canValidateFromNotification(set: NextSet | null): boolean {
  return Boolean(set && set.reps > 0)
}

export interface DescribedNextSet {
  exerciseId: string
  entryKey: string
  setId: string
  /** Exercise name. */
  title: string
  /** e.g. "80 kg × 5 · série 2/4" */
  detail: string
  canValidate: boolean
}

/** Next set as shown in the notification (names and numbers come from the interface). */
export function describeNextSet(
  entries: NextSetEntry[] | undefined,
  en: boolean,
  nameOf: (exerciseId: string) => string | undefined,
  formatKg: (kg: number) => string,
): DescribedNextSet | null {
  const next = entries ? findNextSet(entries) : null
  if (!next) return null
  const load =
    next.reps > 0
      ? next.weightKg > 0
        ? `${formatKg(next.weightKg)} kg × ${next.reps}`
        : `${next.reps} ${en ? 'reps' : 'rép.'}`
      : ''
  const position = `${en ? 'set' : 'série'} ${next.setNumber}/${next.setCount}`
  return {
    exerciseId: next.exerciseId,
    entryKey: next.entryKey,
    setId: next.setId,
    title: nameOf(next.exerciseId) ?? next.exerciseId,
    detail: load ? `${load} · ${position}` : position,
    canValidate: canValidateFromNotification(next),
  }
}

/**
 * Wall-clock start of the workout, without its paused time, so the
 * notification's chronometer shows the same time as the app. Stable while the
 * workout clock runs (both values move together).
 */
export function workoutClockStartMs(session: {
  elapsedSeconds: number
  lastTickAtMs?: number
  paused?: boolean
}): number | undefined {
  if (session.paused) return undefined // the notification's clock cannot stand still: hide it
  const anchor = session.lastTickAtMs ?? Date.now()
  return Math.round((anchor - session.elapsedSeconds * 1000) / 1000) * 1000
}
