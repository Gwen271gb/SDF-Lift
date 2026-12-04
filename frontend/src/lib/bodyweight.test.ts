import { describe, expect, it } from 'vitest'
import {
  latestBodyweightKg,
  removeBodyweightEntry,
  sanitizeBodyweightLog,
  upsertBodyweightEntry,
} from '@/lib/bodyweight'

describe('bodyweight log', () => {
  it('replaces same-day entry and keeps sorted order', () => {
    let log = upsertBodyweightEntry([], 80, '2026-12-02')
    log = upsertBodyweightEntry(log, 79, '2026-12-01')
    log = upsertBodyweightEntry(log, 81, '2026-12-02')
    expect(log).toEqual([
      { date: '2026-12-01', kg: 79 },
      { date: '2026-12-02', kg: 81 },
    ])
    expect(latestBodyweightKg(log, 70)).toBe(81)
  })

  it('removes entries and falls back when empty', () => {
    const log = removeBodyweightEntry([{ date: '2026-12-01', kg: 79 }], '2026-12-01')
    expect(log).toEqual([])
    expect(latestBodyweightKg(log, 70)).toBe(70)
  })

  it('sanitizes malformed data', () => {
    expect(sanitizeBodyweightLog(undefined)).toEqual([])
    expect(
      sanitizeBodyweightLog([{ date: 'x', kg: 1 }, { date: '2026-12-01', kg: 80 }]),
    ).toEqual([{ date: '2026-12-01', kg: 80 }])
  })
})
