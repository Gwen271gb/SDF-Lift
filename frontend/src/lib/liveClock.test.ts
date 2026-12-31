import { describe, expect, it } from 'vitest'
import { restEndsAtMs, sessionElapsedSeconds, settleRest } from './liveClock'
import { createStateWriter } from './persistState'
import { formatDate, newestFirst, oldestFirst } from './logsOrder'
import { workoutClockStartMs } from './nextSet'

const T0 = 1_800_000_000_000

describe('workout clock', () => {
  it('counts from the anchor, screen locked or not', () => {
    const s = { elapsedSeconds: 100, lastTickAtMs: T0, paused: false }
    expect(sessionElapsedSeconds(s, T0 + 999)).toBe(100)
    expect(sessionElapsedSeconds(s, T0 + 3_600_500)).toBe(3700)
  })
  it('does not move while paused, nor back when the phone clock does', () => {
    expect(sessionElapsedSeconds({ elapsedSeconds: 100, lastTickAtMs: T0, paused: true }, T0 + 50_000)).toBe(100)
    expect(sessionElapsedSeconds({ elapsedSeconds: 100, lastTickAtMs: T0, paused: false }, T0 - 50_000)).toBe(100)
  })
})

describe('notification workout clock', () => {
  it('starts at the workout time, and is hidden during a pause', () => {
    const session = { elapsedSeconds: 300, lastTickAtMs: 1_000_000_000, paused: false }
    expect(workoutClockStartMs(session)).toBe(1_000_000_000 - 300_000)
    expect(workoutClockStartMs({ ...session, paused: true })).toBeUndefined()
  })
})

describe('rest timer', () => {
  const timer = { running: true, durationSeconds: 120, remainingSeconds: 120, lastUpdatedAtMs: T0 }
  it('gives the remaining time and keeps the same end', () => {
    const later = settleRest(timer, false, T0 + 30_400)
    expect(later.remainingSeconds).toBe(90)
    expect(restEndsAtMs(later, false)).toBe(restEndsAtMs(timer, false))
    expect(settleRest(timer, false, T0 + 999_000).remainingSeconds).toBe(0)
  })
  it('counts up to 99:59 and never ends', () => {
    const up = { ...timer, remainingSeconds: 0 }
    expect(settleRest(up, true, T0 + 65_000).remainingSeconds).toBe(65)
    expect(settleRest(up, true, T0 + 99_999_000).remainingSeconds).toBe(5999)
    expect(restEndsAtMs(up, true)).toBeNull()
  })
  it('is left alone when stopped', () => {
    const stopped = { ...timer, running: false }
    expect(settleRest(stopped, false, T0 + 30_000)).toBe(stopped)
    expect(restEndsAtMs(stopped, false)).toBeNull()
  })
})

describe('state writer', () => {
  it('stores the same data as JSON.stringify and follows changes', () => {
    let saved = ''
    const write = createStateWriter<Record<string, unknown>>('k', { setItem: (_k, v) => void (saved = v) })
    const logs = [{ id: 'a', note: 'é "x"' }]
    const state = { logs, session: null, missing: undefined, n: 1 }
    expect(write(state)).toBe(true)
    expect(JSON.parse(saved)).toEqual(JSON.parse(JSON.stringify(state)))
    write({ ...state, n: 2, logs: [...logs, { id: 'b' }] })
    expect(JSON.parse(saved)).toEqual({ logs: [{ id: 'a', note: 'é "x"' }, { id: 'b' }], session: null, n: 2 })
  })
  it('reports a full storage', () => {
    const write = createStateWriter<{ a: number }>('k', {
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError')
      },
    })
    expect(write({ a: 1 })).toBe(false)
  })
})

describe('workout order', () => {
  it('sorts once per list, both ways, without touching it', () => {
    const logs = ['2026-01-02T10:00:00', '2026-01-03T10:00:00', '2026-01-01T10:00:00'].map((startedAt) => ({ startedAt }))
    const copy = [...logs]
    expect(oldestFirst(logs).map((l) => l.startedAt.slice(8, 10))).toEqual(['01', '02', '03'])
    expect(newestFirst(logs).map((l) => l.startedAt.slice(8, 10))).toEqual(['03', '02', '01'])
    expect(oldestFirst(logs)).toBe(oldestFirst(logs))
    expect(logs).toEqual(copy)
  })
  it('formats dates like toLocaleDateString', () => {
    const d = new Date(2026, 1, 3)
    const o = { day: '2-digit', month: 'short' } as const
    expect(formatDate(d, 'fr-FR', o)).toBe(d.toLocaleDateString('fr-FR', o))
    expect(formatDate(new Date(NaN), 'fr-FR', o)).toBe(new Date(NaN).toLocaleDateString('fr-FR', o))
  })
})
