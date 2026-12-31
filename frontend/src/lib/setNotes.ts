/**
 * Comments on sets. A comment normally belongs to its workout only ("shoulder felt off");
 * a kept one ("seat on 4") comes back on the same set of the next workouts.
 *
 * Shared by both interfaces: relative imports only.
 */
import type { SetLog } from '../types/workout'

/** Comment fields of the new set made from `previous`: those of a kept comment, else none. */
export function carriedNote(previous: SetLog): Pick<SetLog, 'note' | 'noteKept'> {
  return previous.noteKept && previous.note?.trim()
    ? { note: previous.note, noteKept: true }
    : { note: undefined, noteKept: undefined }
}

const isWarmup = (s: SetLog) => s.setType === 'warmup' || (s.setType === undefined && Boolean(s.isWarmup))

/**
 * Sets the comment of `setId` can be copied to: same kind (warm-up or not) and no comment
 * yet, so that nothing written is ever replaced.
 */
export function noteCopyTargets<T extends SetLog>(sets: T[], setId: string): T[] {
  const source = sets.find((s) => s.id === setId)
  if (!source?.note?.trim()) return []
  return sets.filter((s) => s.id !== setId && !s.note?.trim() && isWarmup(s) === isWarmup(source))
}
