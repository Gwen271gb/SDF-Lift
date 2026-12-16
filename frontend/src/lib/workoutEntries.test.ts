import { describe, expect, it } from 'vitest'
import { entryKey, findExerciseEntry, mergeEntriesByExercise, newEntryKey, newSetId } from './workoutEntries'
import { findNextSet } from './nextSet'

const set = (id: string, completed = false) => ({ id, completed, weightKg: 10, reps: 12 })

describe('workoutEntries (same exercise twice in a workout)', () => {
  it('keys entries, falling back on the exercise id for older workouts', () => {
    expect(entryKey({ exerciseId: 'lateral-raise' })).toBe('lateral-raise')
    const a = newEntryKey('lateral-raise')
    const b = newEntryKey('lateral-raise')
    expect(a).not.toBe(b)
    expect(entryKey({ exerciseId: 'lateral-raise', key: a })).toBe(a)
    expect(newSetId('act', 'x', 0)).not.toBe(newSetId('act', 'x', 0))
  })

  it('merges the appearances of an exercise for stats', () => {
    const entries = [
      { exerciseId: 'raise', sets: [set('a')] },
      { exerciseId: 'triceps', sets: [set('b')] },
      { exerciseId: 'raise', sets: [set('c'), set('d')] },
    ]
    const merged = mergeEntriesByExercise(entries)
    expect(merged.map((e) => e.exerciseId)).toEqual(['raise', 'triceps'])
    expect(merged[0].sets.map((s) => s.id)).toEqual(['a', 'c', 'd'])
    expect(findExerciseEntry(entries, 'raise')?.sets).toHaveLength(3)
    expect(findExerciseEntry(entries, 'squat')).toBeUndefined()
    // The workout itself is left untouched.
    expect(entries[0].sets).toHaveLength(1)
  })

  it('points the notification at the right appearance', () => {
    const next = findNextSet([
      { exerciseId: 'raise', key: 'raise~1', sets: [set('a', true)] },
      { exerciseId: 'triceps', key: 'triceps~1', sets: [set('b', true)] },
      { exerciseId: 'raise', key: 'raise~2', sets: [set('c')] },
    ])
    expect(next).toMatchObject({ exerciseId: 'raise', entryKey: 'raise~2', setId: 'c' })
  })
})
