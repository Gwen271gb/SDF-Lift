import { describe, expect, it } from 'vitest'
import {
  checkFinishTimes,
  checkInMark,
  cleanCheckIn,
  formatFinishDuration,
  initialFinishTimes,
  joinLocalIso,
  splitLocalIso,
} from './finishWorkout'

describe('finish workout times', () => {
  it('ends at start + trained time (pauses not counted)', () => {
    expect(initialFinishTimes('2026-12-07T18:10:42', 3725)).toEqual({
      startIso: '2026-12-07T18:10:00',
      endIso: '2026-12-07T19:12:00',
    })
  })

  it('opens valid even for a workout just started', () => {
    expect(initialFinishTimes('2026-12-07T18:10:42', 0)).toEqual({
      startIso: '2026-12-07T18:10:00',
      endIso: '2026-12-07T18:11:00',
    })
  })

  it('crosses midnight', () => {
    const { endIso } = initialFinishTimes('2026-12-07T23:30:00', 3600)
    expect(endIso).toBe('2026-12-08T00:30:00')
  })

  it('checks end after start and long workouts', () => {
    expect(checkFinishTimes('2026-12-07T18:00:00', '2026-12-07T19:05:00')).toEqual({ minutes: 65, valid: true, long: false })
    expect(checkFinishTimes('2026-12-07T18:00:00', '2026-12-07T17:00:00').valid).toBe(false)
    expect(checkFinishTimes('2026-12-07T18:00:00', '2026-12-07T18:00:00').valid).toBe(false)
    expect(checkFinishTimes('2026-12-07T08:00:00', '2026-12-07T15:00:00').long).toBe(true)
  })

  it('splits and joins date / time fields', () => {
    expect(splitLocalIso('2026-12-07T18:05:00')).toEqual({ date: '2026-12-07', time: '18:05' })
    expect(joinLocalIso('2026-12-07', '18:05')).toBe('2026-12-07T18:05:00')
  })

  it('formats durations', () => {
    expect(formatFinishDuration(52)).toBe('52 min')
    expect(formatFinishDuration(65)).toBe('1 h 05')
    expect(formatFinishDuration(-3)).toBe('-3 min')
  })
})

describe('check-in sliders', () => {
  it('keeps only the sliders that were moved', () => {
    expect(cleanCheckIn({})).toBeUndefined()
    expect(cleanCheckIn({ feeling: 72 })).toEqual({ feeling: 72 })
    expect(cleanCheckIn({ sleep: 140, calories: -3, feeling: 41.6 })).toEqual({ feeling: 42, sleep: 100, calories: 0 })
  })

  it('names the third of the track', () => {
    expect(checkInMark('feeling', 10, 'fr')).toBe('Mauvais')
    expect(checkInMark('feeling', 50, 'fr')).toBe('Normal')
    expect(checkInMark('calories', 90, 'en')).toBe('Surplus')
  })
})
