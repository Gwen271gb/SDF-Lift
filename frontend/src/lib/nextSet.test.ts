import { describe, expect, it } from 'vitest'
import { canValidateFromNotification, findNextSet, type NextSetEntry } from './nextSet'

const set = (id: string, completed = false, reps = 5) => ({ id, completed, weightKg: 80, reps })

describe('findNextSet', () => {
  it('returns the first unchecked set, exercise after exercise', () => {
    const entries: NextSetEntry[] = [
      { exerciseId: 'squat', sets: [set('a', true), set('b', true)] },
      { exerciseId: 'bench', sets: [set('c', true), set('d'), set('e')] },
    ]
    expect(findNextSet(entries)).toMatchObject({ exerciseId: 'bench', setId: 'd', setNumber: 2, setCount: 3 })
  })

  it('alternates between the exercises of a superset', () => {
    const entries: NextSetEntry[] = [
      { exerciseId: 'curl', supersetId: 'g', sets: [set('a1', true), set('a2')] },
      { exerciseId: 'dips', supersetId: 'g', sets: [set('b1'), set('b2')] },
    ]
    expect(findNextSet(entries)?.setId).toBe('b1')
    entries[1].sets[0].completed = true
    expect(findNextSet(entries)?.setId).toBe('a2')
  })

  it('returns null when everything is done', () => {
    expect(findNextSet([{ exerciseId: 'x', sets: [set('a', true)] }])).toBeNull()
    expect(findNextSet([])).toBeNull()
  })

  it('only validates sets with reps', () => {
    const empty = findNextSet([{ exerciseId: 'x', sets: [set('a', false, 0)] }])
    expect(canValidateFromNotification(empty)).toBe(false)
    expect(canValidateFromNotification(null)).toBe(false)
    expect(canValidateFromNotification(findNextSet([{ exerciseId: 'x', sets: [set('a')] }]))).toBe(true)
  })
})
