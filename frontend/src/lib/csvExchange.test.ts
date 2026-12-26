import { describe, expect, it } from 'vitest'
import { exportLogsToCsv, parseStrengthLogCsv } from './csvExchange'

describe('csvExchange security hardening', () => {
  it('does not resolve Object.prototype keys as exercise aliases', () => {
    const csv = [
      'Date,Workout,Exercise,Weight,Reps',
      '2026-12-01,Test,toString,50,10',
      '2026-12-01,Test,constructor,60,8',
      '2026-12-01,Test,__proto__,70,5',
    ].join('\n')
    const res = parseStrengthLogCsv(csv)
    expect(res.workouts).toHaveLength(1)
    for (const entry of res.workouts[0].entries) {
      expect(typeof entry.exerciseId).toBe('string')
      expect(entry.exerciseId).toMatch(/^custom-imp-/)
    }
  })

  it('bounds imported text lengths and clamps extreme numeric values', () => {
    const longTitle = 'A'.repeat(500)
    const longNote = 'B'.repeat(5000)
    const csv = [
      'Date,Workout,Exercise,Weight,Reps,Note',
      `2026-12-01,${longTitle},Bench Press,9999999,999999,${longNote}`,
      '2026-12-01,Safe,Bench Press,-50,5,ok',
    ].join('\n')
    const res = parseStrengthLogCsv(csv)
    const first = res.workouts.find((w) => w.title.startsWith('A'))!
    expect(first.title.length).toBeLessThanOrEqual(120)
    expect(first.entries[0].sets[0].weightKg).toBe(0)
    expect(first.entries[0].sets[0].reps).toBe(10_000)
    expect(first.entries[0].sets[0].note!.length).toBeLessThanOrEqual(2000)

    const second = res.workouts.find((w) => w.title === 'Safe')!
    expect(second.entries[0].sets[0].weightKg).toBe(0)
  })

  it('neutralizes spreadsheet formula injection on CSV export', () => {
    const csv = exportLogsToCsv([
      {
        id: 'w1',
        title: '=CMD("calc")',
        colorId: 'indigo',
        startedAt: '2026-12-01T18:00:00',
        durationMinutes: 45,
        entries: [
          {
            exerciseId: 'bench-press',
            sets: [{ id: 's1', weightKg: 100, reps: 5, note: '@SUM(A1:A2)' }],
          },
        ],
      },
    ])
    expect(csv).toContain(`"'=CMD(""calc"")"`)
    expect(csv).toContain("'@SUM(A1:A2)")
  })
})
