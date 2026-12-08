import { describe, expect, it } from 'vitest'
import { effectiveSets, muscleIntensityLevel, muscleLevelRange } from './muscleIntensity'

describe('muscle intensity', () => {
  it('weighs secondary sets less than primary ones', () => {
    // Screenshot case (7 days): lats 21 primary sets vs triceps 8 primary + 12 secondary.
    const lats = effectiveSets(21, 0, 0.5)
    const triceps = effectiveSets(8, 12, 0.5)
    expect(triceps).toBe(14)
    expect(muscleIntensityLevel(lats, 'week')).toBe(4)
    expect(muscleIntensityLevel(triceps, 'week')).toBe(3)
    // Secondary only, a few sets: barely lit.
    expect(muscleIntensityLevel(effectiveSets(0, 8, 0.5), 'week')).toBe(1)
  })

  it('uses smaller bounds for a single workout', () => {
    expect(muscleIntensityLevel(0, 'day')).toBe(0)
    expect(muscleIntensityLevel(1.5, 'day')).toBe(1)
    expect(muscleIntensityLevel(5, 'day')).toBe(2)
    expect(muscleIntensityLevel(8, 'day')).toBe(3)
    expect(muscleIntensityLevel(12, 'day')).toBe(4)
  })

  it('describes the levels', () => {
    expect(muscleLevelRange(1, 'day', 'fr')).toBe('≤ 3 séries')
    expect(muscleLevelRange(4, 'week', 'en')).toBe('18+ sets')
  })
})
