import { describe, expect, it } from 'vitest'
import { livePrDisplay, livePrState, priorBest } from './livePr'

// Epley, like the default formula
const epley = (w: number, r: number) => (r === 1 ? w : Math.round(w * (1 + r / 30) * 10) / 10)

const logs = [
  { id: 'a', startedAt: '2026-12-01T10:00:00', entries: [{ exerciseId: 'bench', sets: [{ weightKg: 100, reps: 6 }, { weightKg: 90, reps: 8 }] }] },
  { id: 'b', startedAt: '2026-12-05T10:00:00', entries: [{ exerciseId: 'bench', sets: [{ weightKg: 105, reps: 1 }] }] },
  { id: 'c', startedAt: '2026-12-03T10:00:00', entries: [{ exerciseId: 'squat', sets: [{ weightKg: 200, reps: 1 }] }] },
]

describe('priorBest', () => {
  it('keeps the heaviest weight and the best estimated 1RM', () => {
    const best = priorBest(logs, 'bench', epley)
    expect(best.weightKg).toBe(105)
    expect(best.e1rm).toBe(120) // 100 × 6
    expect(best.top).toEqual({ weightKg: 100, reps: 6 })
  })

  it('ignores the edited log and later logs', () => {
    expect(priorBest(logs, 'bench', epley, { excludeLogId: 'a' }).top).toEqual({ weightKg: 105, reps: 1 })
    expect(priorBest(logs, 'bench', epley, { beforeIso: '2026-12-04T00:00:00' }).weightKg).toBe(100)
  })
})

describe('livePrState', () => {
  const prior = priorBest(logs, 'bench', epley)
  const set = (id: string, weightKg: number, reps: number, completed: boolean) => ({ id, weightKg, reps, completed })

  it('flags completed sets that beat the record, then raises it', () => {
    const s = livePrState(
      [set('1', 92.5, 8, true), set('2', 100, 7, true), set('3', 100, 7, true), set('4', 102.5, 7, false)],
      prior,
      epley,
    )
    expect([...s.prSetIds]).toEqual(['2']) // set 3 only ties set 2
    expect(s.record.top).toEqual({ weightKg: 100, reps: 7 })
    expect(s.candidateSetId).toBe('4')
  })

  it('a heavier weight is a record even with a lower 1RM', () => {
    const s = livePrState([set('1', 107.5, 1, true)], prior, epley)
    expect([...s.prSetIds]).toEqual(['1'])
  })

  it('skips the sets left to do that would not beat the record (warm-ups)', () => {
    expect(livePrState([set('w', 60, 10, false), set('1', 110, 5, false)], prior, epley).candidateSetId).toBe('1')
    expect(livePrState([set('w', 60, 10, false), set('1', 90, 8, false)], prior, epley).candidateSetId).toBeNull()
  })

  it('the first time, compares with the sets done in this workout', () => {
    const first = priorBest(logs, 'row', epley)
    expect(livePrState([set('1', 60, 10, false)], first, epley).candidateSetId).toBeNull()
    const s = livePrState([set('1', 60, 10, true), set('2', 65, 10, true), set('3', 70, 10, false)], first, epley)
    expect([...s.prSetIds]).toEqual(['2'])
    expect(s.record.top).toEqual({ weightKg: 65, reps: 10 })
    expect(s.candidateSetId).toBe('3')
  })

  it('checks the set being typed rather than the next one', () => {
    const sets = [set('1', 110, 6, false), set('2', 112.5, 6, false), set('3', 90, 8, false)]
    expect(livePrState(sets, prior, epley).candidateSetId).toBe('1')
    expect(livePrState(sets, prior, epley, '2').candidateSetId).toBe('2')
    expect(livePrState(sets, prior, epley, '3').candidateSetId).toBeNull()
  })

  it('defaults to the badge display', () => {
    expect(livePrDisplay(undefined)).toBe('badge')
    expect(livePrDisplay('target')).toBe('target')
  })
})
