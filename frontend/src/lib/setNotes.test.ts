import { describe, expect, it } from 'vitest'
import type { SetLog } from '../types/workout'
import { carriedNote, noteCopyTargets } from './setNotes'

const set = (id: string, patch: Partial<SetLog> = {}): SetLog => ({ id, reps: 8, weightKg: 80, ...patch })

describe('set comments', () => {
  it('carries over kept comments only', () => {
    expect(carriedNote(set('a', { note: 'Seat 4', noteKept: true }))).toEqual({ note: 'Seat 4', noteKept: true })
    expect(carriedNote(set('a', { note: 'Tired' })).note).toBeUndefined()
    expect(carriedNote(set('a', { note: ' ', noteKept: true })).noteKept).toBeUndefined()
  })

  it('copies to sets of the same kind without a comment', () => {
    const sets = [
      set('w', { setType: 'warmup' }),
      set('a', { note: 'Slow' }),
      set('b', { note: 'Other' }),
      set('c'),
      set('d', { setType: 'dropset' }),
    ]
    expect(noteCopyTargets(sets, 'a').map((s) => s.id)).toEqual(['c', 'd'])
    expect(noteCopyTargets(sets, 'c')).toEqual([])
  })
})
