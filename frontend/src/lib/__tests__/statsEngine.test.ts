import { describe, expect, it } from 'vitest'
import {
  APP_REFERENCE_NOW,
  INITIAL_LOGGED_WORKOUTS,
} from '@/data/seedWorkouts'
import {
  computeAllPrHits,
  computeColorDistribution,
  computeConsistencyGrid,
  computeExerciseHistory,
  computeExerciseRecordsTable,
  computeExerciseStats,
  computeMonthlyDotCalendars,
  computeMonthlyReport,
  computeMostTrainedExercises,
  computeMuscleBalance,
  computeMuscleBreakdown,
  computeMuscleGroupsChartSeries,
  computeOverviewSeries,
  computeRepZones,
  computeVolumeTrendSeries,
  computeWorkoutHighlights,
  computeWorkoutTotals,
  estimateOneRepMax,
  filterLogsByPeriod,
  formatDeltaLabel,
  sumPeriodKpis,
} from '@/lib/statsEngine'
import type { LoggedWorkout } from '@/types/workout'

describe('statsEngine', () => {
  it('calculates Epley 1RM accurately and handles edge cases', () => {
    expect(estimateOneRepMax(100, 1)).toBe(100)
    expect(estimateOneRepMax(100, 10)).toBe(133.3)
    expect(estimateOneRepMax(0, 10)).toBe(0)
    expect(estimateOneRepMax(80, 0)).toBe(0)
  })

  it('excludes warmup sets from workout totals', () => {
    const sample: LoggedWorkout = {
      id: 'test-w',
      title: 'Test',
      colorId: 'cyan',
      startedAt: '2026-11-28T10:00:00',
      durationMinutes: 60,
      entries: [
        {
          exerciseId: 'bench-press',
          sets: [
            { id: 's0', reps: 12, weightKg: 40, isWarmup: true },
            { id: 's1', reps: 8, weightKg: 100 },
            { id: 's2', reps: 6, weightKg: 110 },
          ],
        },
      ],
    }

    const totals = computeWorkoutTotals(sample)
    expect(totals.sets).toBe(2)
    expect(totals.reps).toBe(14)
    expect(totals.liftedKg).toBe(8 * 100 + 6 * 110)
    expect(totals.heaviestKg).toBe(110)
  })

  it('filters logs across 7d, 28d, 90d, and all consistently with overview cumulative totals', () => {
    const p7 = filterLogsByPeriod(INITIAL_LOGGED_WORKOUTS, '7d', APP_REFERENCE_NOW)
    const p28 = filterLogsByPeriod(INITIAL_LOGGED_WORKOUTS, '28d', APP_REFERENCE_NOW)
    const p90 = filterLogsByPeriod(INITIAL_LOGGED_WORKOUTS, '90d', APP_REFERENCE_NOW)
    const pAll = filterLogsByPeriod(INITIAL_LOGGED_WORKOUTS, 'all', APP_REFERENCE_NOW)

    expect(p7.current.length).toBe(4)
    expect(p28.current.length).toBeGreaterThan(p7.current.length)
    expect(p90.current.length).toBeGreaterThanOrEqual(p28.current.length)
    expect(pAll.current.length).toBe(INITIAL_LOGGED_WORKOUTS.length)

    const kpis28 = sumPeriodKpis(p28.current)
    const seriesLifted = computeOverviewSeries(
      INITIAL_LOGGED_WORKOUTS,
      '28d',
      'lifted',
      'cumulative',
      APP_REFERENCE_NOW,
    )
    expect(seriesLifted[seriesLifted.length - 1].current).toBe(kpis28.liftedKg)

    const seriesWorkouts = computeOverviewSeries(
      INITIAL_LOGGED_WORKOUTS,
      '28d',
      'workouts',
      'cumulative',
      APP_REFERENCE_NOW,
    )
    expect(seriesWorkouts[seriesWorkouts.length - 1].current).toBe(kpis28.workouts)
  })

  it('computes color distribution summing to total workouts', () => {
    const p28 = filterLogsByPeriod(
      INITIAL_LOGGED_WORKOUTS,
      '28d',
      APP_REFERENCE_NOW,
    ).current
    const dist = computeColorDistribution(p28)
    const totalCount = dist.reduce((acc, d) => acc + d.workoutsCount, 0)
    const totalVol = dist.reduce((acc, d) => acc + d.volumeKg, 0)

    expect(totalCount).toBe(p28.length)
    expect(totalVol).toBe(sumPeriodKpis(p28).liftedKg)
  })

  it('computes muscle breakdown, push/pull balance, and rep zones without NaN', () => {
    const p28 = filterLogsByPeriod(
      INITIAL_LOGGED_WORKOUTS,
      '28d',
      APP_REFERENCE_NOW,
    ).current
    const muscles = computeMuscleBreakdown(p28)
    expect(muscles.length).toBeGreaterThan(5)
    expect(muscles[0].effectiveSets).toBeGreaterThan(0)

    const balance = computeMuscleBalance(p28)
    expect(balance.upperPct + balance.lowerPct + balance.corePct).toBe(100)

    const zones = computeRepZones(p28)
    const pctSum = zones.reduce((acc, z) => acc + z.percentage, 0)
    expect(pctSum).toBe(100)
  })

  it('computes exercise stats, rep max ladder, and PR highlights accurately', () => {
    const benchStats = computeExerciseStats(
      INITIAL_LOGGED_WORKOUTS,
      'bench-press',
      APP_REFERENCE_NOW,
    )
    expect(benchStats.sessionsCount).toBeGreaterThanOrEqual(5)
    expect(benchStats.bestWeightKg).toBe(100)
    // 100 kg x 6 reps -> 100 * (1 + 6/30) = 120 kg
    expect(benchStats.best1RM).toBe(120)

    const rm5 = benchStats.repMaxLadder.find((r) => r.targetReps === 5)
    expect(rm5?.bestWeightKg).toBe(100)

    const latestLegday = INITIAL_LOGGED_WORKOUTS.find(
      (w) => w.id === 'log-2026-11-28',
    )!
    const prs = computeWorkoutHighlights(latestLegday, INITIAL_LOGGED_WORKOUTS)
    expect(prs.some((p) => p.exerciseId === 'hip-thrust-machine')).toBe(true)
    expect(prs.some((p) => p.exerciseId === 'hip-adduction')).toBe(true)
  })

  it('handles monthly reports, consistency streak, and zero-previous deltas safely', () => {
    const report = computeMonthlyReport(INITIAL_LOGGED_WORKOUTS, '2026-11')
    expect(report.current.workouts).toBeGreaterThan(10)
    expect(report.previous.workouts).toBeGreaterThan(0)
    expect(report.topExercises.length).toBe(5)

    const grid = computeConsistencyGrid(
      INITIAL_LOGGED_WORKOUTS,
      12,
      APP_REFERENCE_NOW,
    )
    expect(grid.weeks.length).toBe(12)
    expect(grid.currentStreakWeeks).toBeGreaterThanOrEqual(4)

    expect(formatDeltaLabel(10, 0).label).toBe('Nouveau')
    expect(formatDeltaLabel(0, 0).label).toBe('stable')

    const calendars = computeMonthlyDotCalendars(
      INITIAL_LOGGED_WORKOUTS,
      3,
      APP_REFERENCE_NOW,
    )
    expect(calendars.length).toBe(3)
    expect(calendars[2].label).toBe('Novembre')
    expect(calendars[2].workoutsCount).toBe(15)
    expect(
      calendars[2].cells.filter((c) => c.inMonth && c.level === 2).length,
    ).toBe(15)
  })

  it('computes volume trend series, most trained exercises, records table, and PR hits', () => {
    const volDaily = computeVolumeTrendSeries(
      INITIAL_LOGGED_WORKOUTS,
      '28d',
      'day',
      APP_REFERENCE_NOW,
    )
    expect(volDaily.length).toBeGreaterThan(5)
    expect(volDaily[0].dataPointKg).toBeGreaterThan(0)
    expect(volDaily[0].trendLineKg).toBeGreaterThan(0)

    const volWeekly = computeVolumeTrendSeries(
      INITIAL_LOGGED_WORKOUTS,
      '90d',
      'week',
      APP_REFERENCE_NOW,
    )
    expect(volWeekly.length).toBeLessThanOrEqual(
      computeVolumeTrendSeries(
        INITIAL_LOGGED_WORKOUTS,
        '90d',
        'day',
        APP_REFERENCE_NOW,
      ).length,
    )

    const mostTrained = computeMostTrainedExercises(INITIAL_LOGGED_WORKOUTS)
    expect(mostTrained.length).toBeGreaterThan(10)
    expect(mostTrained[0].sessionsCount).toBeGreaterThanOrEqual(
      mostTrained[1].sessionsCount,
    )

    const benchRecordsReps = computeExerciseRecordsTable(
      INITIAL_LOGGED_WORKOUTS,
      'bench-press',
      'reps',
      2026,
    )
    const row6Reps = benchRecordsReps.find((r) => r.primaryValue === 6)
    expect(row6Reps?.secondaryValue).toBe(100)

    const benchRecordsWeight = computeExerciseRecordsTable(
      INITIAL_LOGGED_WORKOUTS,
      'bench-press',
      'weight',
      'all',
    )
    expect(benchRecordsWeight[0].primaryValue).toBe(100)
    expect(benchRecordsWeight[0].secondaryValue).toBe(6)

    const benchHistory = computeExerciseHistory(
      INITIAL_LOGGED_WORKOUTS,
      'bench-press',
    )
    expect(benchHistory.length).toBeGreaterThanOrEqual(5)

    const prHits = computeAllPrHits(INITIAL_LOGGED_WORKOUTS)
    const nonBaseline = prHits.filter((h) => !h.isBaseline)
    expect(nonBaseline.length).toBeGreaterThan(5)
    expect(nonBaseline[0].gainLabel).toMatch(/^\+/)

    const scoped28 = filterLogsByPeriod(
      INITIAL_LOGGED_WORKOUTS,
      '28d',
      APP_REFERENCE_NOW,
    ).current
    const sinceStartMuscles = computeMuscleGroupsChartSeries(
      INITIAL_LOGGED_WORKOUTS,
      scoped28,
      '28d',
      'since-start-weekly',
      APP_REFERENCE_NOW,
    )
    expect(sinceStartMuscles.weeksSpan).toBeGreaterThan(10)
    expect(sinceStartMuscles.earliestLabel).toBeTruthy()
    expect(sinceStartMuscles.items[0].effective).toBeGreaterThan(0)
  })
})
