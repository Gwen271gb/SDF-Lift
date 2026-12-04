import { describe, expect, it } from 'vitest'
import {
  computeWeekSummary,
  fromDateKey,
  getWeekStart,
  monthlyTargetFromWeeklyGoal,
  shiftWeekKey,
  toDateKey,
} from '@/lib/weekCalendar'
import type { LoggedWorkout } from '@/types/workout'

function makeLog(id: string, startedAt: string, sets: Array<[number, number]>): LoggedWorkout {
  return {
    id,
    title: id,
    colorId: 'indigo',
    startedAt,
    durationMinutes: 60,
    entries: [
      {
        exerciseId: 'bench-press',
        sets: sets.map(([weightKg, reps], i) => ({ id: `${id}-${i}`, weightKg, reps })),
      },
    ],
  } as LoggedWorkout
}

describe('weekCalendar', () => {
  it('computes week start for monday and sunday starts', () => {
    const thursday = new Date(2026, 10, 19) // jeu. 19 nov. 2026
    expect(toDateKey(getWeekStart(thursday, 'monday'))).toBe('2026-11-16')
    expect(toDateKey(getWeekStart(thursday, 'sunday'))).toBe('2026-11-15')
    // Un dimanche appartient à la semaine commencée le lundi précédent
    expect(toDateKey(getWeekStart(new Date(2026, 10, 22), 'monday'))).toBe('2026-11-16')
  })

  it('shifts weeks across month boundaries using local dates', () => {
    expect(shiftWeekKey('2026-11-30', 1)).toBe('2026-12-07')
    expect(shiftWeekKey('2026-11-02', -1)).toBe('2026-10-26')
    expect(toDateKey(fromDateKey('2026-03-29'))).toBe('2026-03-29')
  })

  it('summarises only the workouts of the selected week', () => {
    const logs = [
      makeLog('before', '2026-11-15T18:00:00', [[100, 5]]),
      makeLog('mon', '2026-11-16T18:00:00', [[100, 5], [100, 5]]),
      makeLog('sun', '2026-11-22T10:00:00', [[50, 10]]),
      makeLog('after', '2026-11-23T18:00:00', [[100, 5]]),
    ]
    const summary = computeWeekSummary(logs, '2026-11-16')
    expect(summary.workouts.map((w) => w.id)).toEqual(['mon', 'sun'])
    expect(summary.sets).toBe(3)
    expect(summary.liftedKg).toBe(1500)
    expect(toDateKey(summary.end)).toBe('2026-11-22')
  })

  it('derives the monthly ring target from the weekly goal', () => {
    expect(monthlyTargetFromWeeklyGoal(4, 2026, 10)).toBe(17) // 30 jours
    expect(monthlyTargetFromWeeklyGoal(3, 2026, 1)).toBe(12) // février 28 jours
    expect(monthlyTargetFromWeeklyGoal(0, 2026, 1)).toBe(1)
  })
})
