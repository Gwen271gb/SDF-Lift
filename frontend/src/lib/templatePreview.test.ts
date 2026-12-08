import { describe, expect, it } from 'vitest'
import { formatPreviewDuration, templatePreviewStats } from './templatePreview'

const exercises = [
  { exerciseId: 'bench', sets: [{ weightKg: 80, reps: 8, warmup: false }, { weightKg: 80, reps: 6, warmup: false }] },
  { exerciseId: 'fly', sets: [{ weightKg: 20, reps: 12, warmup: false }] },
]
const muscles = (id: string) =>
  id === 'bench'
    ? { primary: ['chest' as never], secondary: ['triceps' as never, 'front-delts' as never] }
    : id === 'fly'
      ? { primary: ['chest' as never], secondary: [] }
      : undefined

describe('templatePreviewStats', () => {
  it('counts exercises, sets, reps and the muscles worked', () => {
    const s = templatePreviewStats({ templateId: 't', exercises, logs: [], muscles, restSeconds: () => 90 })
    expect([s.exerciseCount, s.setCount, s.repCount]).toEqual([2, 3, 26])
    // chest: 3 primary sets; triceps/delts: 2 secondary sets x 0.5 = 1
    expect(s.muscleLevels).toEqual({ chest: 1, triceps: 1, 'front-delts': 1 })
    // 3 sets × (90 s rest + 45 s) = 6,75 min
    expect(s.estimatedMinutes).toBe(7)
    expect(s.timesDone).toBe(0)
  })

  it('weights secondary sets and ignores warm-ups', () => {
    const heavy = [
      { exerciseId: 'bench', sets: [...Array(8)].map((_, i) => ({ weightKg: 80, reps: 8, warmup: i === 0 })) },
    ]
    const s = templatePreviewStats({ templateId: 't', exercises: heavy, logs: [], muscles, restSeconds: () => 90 })
    // 7 working sets: chest 7 -> level 3, triceps 3.5 -> level 2
    expect(s.muscleLevels).toEqual({ chest: 3, triceps: 2, 'front-delts': 2 })
    const full = templatePreviewStats({ templateId: 't', exercises: heavy, logs: [], muscles, restSeconds: () => 90, secondaryWeight: 1 })
    expect(full.muscleLevels.triceps).toBe(3)
  })

  it('uses the average duration of the times it was done', () => {
    const logs = [
      { templateId: 't', durationMinutes: 60 },
      { templateId: 't', durationMinutes: 70 },
      { templateId: 'other', durationMinutes: 10 },
    ]
    const s = templatePreviewStats({ templateId: 't', exercises, logs, muscles, restSeconds: () => 90 })
    expect(s.timesDone).toBe(2)
    expect(s.estimatedMinutes).toBe(65)
  })

  it('formats durations', () => {
    expect(formatPreviewDuration(45)).toBe('45 min')
    expect(formatPreviewDuration(64)).toBe('1 h 04')
  })
})
