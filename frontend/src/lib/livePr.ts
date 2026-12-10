/**
 * Records shown live during a workout (Settings › "Records en séance").
 * Shared by both interfaces (the classic one imports it with a relative path),
 * so it must only use relative imports; the 1RM estimate comes from each
 * interface's stats engine (each has its own formula registry).
 *
 * A set is a record when it beats the best weight or the best estimated 1RM
 * done on this exercise before (same rule as the "new records" toast at the
 * end of a workout). The first time an exercise is done, the record is the
 * best set done so far in this workout (the first set is never flagged).
 */

export type LivePrDisplay = 'badge' | 'target' | 'off'

/** "badge" (PR dot on the set) unless the setting says otherwise. */
export function livePrDisplay(setting: LivePrDisplay | undefined): LivePrDisplay {
  return setting ?? 'badge'
}

type Estimate = (weightKg: number, reps: number) => number

export interface PrBest {
  weightKg: number
  e1rm: number
  /** Set with the best estimated 1RM (what the "record to beat" line shows). */
  top: { weightKg: number; reps: number } | null
}

const EMPTY: PrBest = { weightKg: 0, e1rm: 0, top: null }

interface PastLog {
  id: string
  startedAt: string
  entries: Array<{ exerciseId: string; sets: Array<{ weightKg: number; reps: number }> }>
}

/** Best weight and 1RM of an exercise in the logs before `beforeIso` (the edited log excluded). */
export function priorBest(
  logs: PastLog[],
  exerciseId: string,
  estimate: Estimate,
  options: { beforeIso?: string; excludeLogId?: string } = {},
): PrBest {
  const before = options.beforeIso ? new Date(options.beforeIso).getTime() : Infinity
  let best = EMPTY
  for (const log of logs) {
    if (log.id === options.excludeLogId) continue
    if (!(new Date(log.startedAt).getTime() < before)) continue
    for (const entry of log.entries) {
      if (entry.exerciseId !== exerciseId) continue
      for (const s of entry.sets) best = withSet(best, s, estimate)
    }
  }
  return best
}

function withSet(best: PrBest, s: { weightKg: number; reps: number }, estimate: Estimate): PrBest {
  if (!(s.reps > 0) || !(s.weightKg > 0)) return best
  const e1rm = estimate(s.weightKg, s.reps)
  const betterTop = e1rm > best.e1rm
  return {
    weightKg: Math.max(best.weightKg, s.weightKg),
    e1rm: betterTop ? e1rm : best.e1rm,
    top: betterTop ? { weightKg: s.weightKg, reps: s.reps } : best.top,
  }
}

function beats(best: PrBest, s: { weightKg: number; reps: number }, estimate: Estimate): boolean {
  if (!best.top || !(s.reps > 0) || !(s.weightKg > 0)) return false
  return s.weightKg > best.weightKg || estimate(s.weightKg, s.reps) > best.e1rm
}

export interface LivePrState {
  /** Record to beat now: the past best, raised by the sets done in this workout. */
  record: PrBest
  /** Completed sets of this workout that set a record. */
  prSetIds: Set<string>
  /** Set not done yet that would set a record: the one being typed, else the first such set. */
  candidateSetId: string | null
}

export function livePrState(
  sets: Array<{ id: string; weightKg: number; reps: number; completed: boolean }>,
  prior: PrBest,
  estimate: Estimate,
  /** Set being typed on the keypad: it is the one checked, else the first set that would be a record. */
  focusSetId?: string | null,
): LivePrState {
  let record = prior
  const prSetIds = new Set<string>()
  for (const s of sets) {
    if (!s.completed) continue
    if (beats(record, s, estimate)) prSetIds.add(s.id)
    record = withSet(record, s, estimate)
  }
  // The set being typed, else the first set left to do that would beat the
  // record (warm-ups before it don't hide it).
  const focused = focusSetId ? sets.find((s) => s.id === focusSetId && !s.completed) : undefined
  const next = focused ?? sets.find((s) => !s.completed && beats(record, s, estimate))
  const candidateSetId = next && beats(record, next, estimate) ? next.id : null
  return { record, prSetIds, candidateSetId }
}
