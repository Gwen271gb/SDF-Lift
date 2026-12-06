import { describe, expect, it } from 'vitest'
import {
  EXERCISE_CATALOG,
  getAllExercises,
  getExerciseById,
  getMuscleLabel,
  matchesExerciseQuery,
  syncCatalogLanguage,
  syncCustomExercisesRegistry,
} from '@/data/exerciseCatalog'
import { getWorkoutColor } from '@/data/workoutColors'
import { exportLogsToCsv, parseStrengthLogCsv } from '@/lib/csvExchange'
import {
  computeAllPrHits,
  computeExerciseRecordsTable,
  computeMuscleBreakdown,
  computeWorkoutHighlights,
  computeYearlyReport,
  estimateOneRepMax,
  getAvailableReportYears,
  syncOneRmFormula,
  syncSecondaryMuscleWeight,
} from '@/lib/statsEngine'
import {
  computeBarbellPlates,
  computeDailyNutrition,
  computeMaxAttemptWarmup,
  computeMeetAttempts,
  computeOverloadSuggestion,
  computeRestTimerProgress,
  computeRpeEstimation,
  computeStrengthScores,
  computeWarmupRamp,
  formatRestMMSS,
  parseKeypadDigitsToSeconds,
  secondsToKeypadDisplay,
} from '@/lib/workoutTools'
import type { LoggedWorkout } from '@/types/workout'

function makeWorkout(overrides: Partial<LoggedWorkout> = {}): LoggedWorkout {
  return {
    id: 'w-test-1',
    title: 'Upper Test',
    colorId: 'indigo',
    startedAt: '2026-11-10T10:00:00.000Z',
    durationMinutes: 55,
    entries: [
      {
        exerciseId: 'bench-press',
        sets: [
          {
            id: 's-1',
            weightKg: 80,
            reps: 10,
            setType: 'working',
            rir: 2,
          },
          {
            id: 's-2',
            weightKg: 80,
            reps: 10,
            setType: 'working',
            rir: 1,
          },
        ],
      },
    ],
    ...overrides,
  }
}

describe('workoutTools — Plate Calculator, Warm-up Ramp & Progressive Overload', () => {
  it('computes exact barbell plates per side and handles restricted gym plates', () => {
    const exact100 = computeBarbellPlates(100, 20, [25, 20, 15, 10, 5, 2.5, 1.25])
    expect(exact100.achievableTotalKg).toBe(100)
    expect(exact100.remainderKg).toBe(0)
    expect(exact100.perSidePlates).toEqual([
      { weightKg: 25, count: 1 },
      { weightKg: 15, count: 1 },
    ])

    const restricted = computeBarbellPlates(100, 20, [20, 10, 5, 2.5])
    expect(restricted.achievableTotalKg).toBe(100)
    expect(restricted.perSidePlates).toEqual([{ weightKg: 20, count: 2 }])

    const emptyBar = computeBarbellPlates(20, 20)
    expect(emptyBar.perSidePlates).toEqual([])
  })

  it('generates a progressive warm-up ramp rounded to 2.5 kg and supports custom percentages', () => {
    const ramp = computeWarmupRamp(100, 20)
    expect(ramp).toHaveLength(4)
    expect(ramp[0]).toMatchObject({ weightKg: 20, reps: 10 })
    expect(ramp[1].weightKg).toBe(65)
    expect(ramp[2].weightKg).toBe(80)
    expect(ramp[3]).toMatchObject({ weightKg: 90, reps: 1 })

    const customBarbell = computeWarmupRamp(100, 20, 2.5, [
      { percent: 50, reps: 8 },
      { percent: 72, reps: 4 },
      { percent: 85, reps: 2 },
    ])
    expect(customBarbell).toEqual([
      { stepNumber: 1, percent: 50, weightKg: 50, reps: 8 },
      { stepNumber: 2, percent: 72, weightKg: 72.5, reps: 4 },
      { stepNumber: 3, percent: 85, weightKg: 85, reps: 2 },
    ])

    const customMachine = computeWarmupRamp(40, 0, 2.5, [
      { percent: 35, reps: 12 },
      { percent: 70, reps: 6 },
    ])
    expect(customMachine[0].weightKg).toBe(15)
    expect(customMachine[1].weightKg).toBe(27.5)
  })

  it('evaluates progressive overload rules for weight and rep modes', () => {
    const logs = [makeWorkout()]

    const weightSug = computeOverloadSuggestion(logs, 'bench-press', {
      enabled: true,
      mode: 'weight',
      weightStepKg: 2.5,
      repStep: 1,
      targetReps: 10,
    })
    expect(weightSug?.suggestedWeightKg).toBe(82.5)
    expect(weightSug?.suggestedReps).toBe(10)

    const repSug = computeOverloadSuggestion(logs, 'bench-press', {
      enabled: true,
      mode: 'reps',
      weightStepKg: 2.5,
      repStep: 2,
      targetReps: 8,
    })
    expect(repSug?.suggestedWeightKg).toBe(80)
    expect(repSug?.suggestedReps).toBe(12)

    expect(
      computeOverloadSuggestion(logs, 'bench-press', {
        enabled: true,
        mode: 'weight',
        weightStepKg: 2.5,
        repStep: 1,
        targetReps: 12,
      }),
    ).toBeNull()

    expect(
      computeOverloadSuggestion(logs, 'bench-press', {
        enabled: false,
        mode: 'weight',
        weightStepKg: 2.5,
        repStep: 1,
        targetReps: 10,
      }),
    ).toBeNull()
  })
})

describe('csvExchange — StrengthLog app export (epoch start/end, warmup flag)', () => {
  const header =
    'workout,start,end,exercise,specialset,weight,reps,warmup,max,fail,checked,setComment,workoutComment,form,sleep,calories,stress'
  const csv = [
    header,
    // Two workouts with the same title on different days, and two the same day.
    'Push,1796564528657,1796569800000,Leg Extension,,61,9,true,false,false,1796564648519,,"Good, long ""session""",7,7,7,9',
    'Push,1796564528657,1796569800000,Leg Extension,,125,11,false,false,false,1796564958556,"Rear\nfocus",,7,7,7,9',
    'Push,1796564528657,1796569800000,Belt Squat,,80,10,false,false,false,1796571743347,,,7,7,7,9',
    'Push,1796409532775,1796415468085,Odd Belt Squat Variant,,70,8,false,false,false,,,,7,3,6,3',
    'Push,1796380000000,1796383600000,Odd Cable Rear Delt Row,,30,12,false,false,false,,,,7,3,6,3',
    'Push,1796380000000,1796383600000,Odd Cable Rear Delt Row,,30,,false,false,false,,,,7,3,6,3',
  ].join('\n')

  it('keeps one workout per start time, with real dates, durations and warmups', () => {
    const parsed = parseStrengthLogCsv(csv)
    expect(parsed.workouts).toHaveLength(3)
    expect(parsed.setsCount).toBe(5)
    const [latest] = parsed.workouts
    const start = new Date(1796564528657)
    expect(latest.startedAt.slice(0, 10)).toBe(
      `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`,
    )
    expect(latest.durationMinutes).toBe(88)
    expect(latest.notes).toBe('Good, long "session"')
    const legExt = latest.entries.find((e) => e.exerciseId === 'leg-extension')!
    expect(legExt.sets.map((s) => s.setType)).toEqual(['warmup', 'working'])
    expect(legExt.sets[1].note).toBe('Rear\nfocus')
    // Stable ids: importing again replaces instead of duplicating.
    expect(parseStrengthLogCsv(csv).workouts.map((w) => w.id)).toEqual(parsed.workouts.map((w) => w.id))
  })

  it('guesses the muscles of exercises missing from the catalog', () => {
    const parsed = parseStrengthLogCsv(csv)
    const byName = new Map(parsed.newCustomExercises.map((e) => [e.name, e]))
    expect(byName.get('Odd Belt Squat Variant')?.primaryMuscles).toContain('quads')
    expect(byName.get('Odd Cable Rear Delt Row')).toMatchObject({
      category: 'cable',
      primaryMuscles: ['shoulders'],
      pattern: 'pull',
    })
  })
})

describe('csvExchange — StrengthLog CSV Import & Export', () => {
  it('parses StrengthLog CSV sets, set types, RIR and unknown exercises', () => {
    const csv = [
      'Date,Workout,Exercise,Weight,Reps,Type,RIR,Note,Duration',
      '2026-10-15,Push A,Bench Press,60,8,Warmup,4,Bien echauffe,65',
      '2026-10-15,Push A,Bench Press,100,5,Working,2,Top set,65',
      '2026-10-15,Push A,Custom Viking Press,50,12,Drop,0,Drop final,65',
    ].join('\n')

    const parsed = parseStrengthLogCsv(csv)
    expect(parsed.workouts).toHaveLength(1)
    expect(parsed.setsCount).toBe(3)
    expect(parsed.newCustomExercises).toHaveLength(1)
    expect(parsed.newCustomExercises[0].name).toBe('Custom Viking Press')

    const benchEntry = parsed.workouts[0].entries.find(
      (e) => e.exerciseId === 'bench-press',
    )
    expect(parsed.workouts[0].colorId).toBe('indigo')
    expect(getWorkoutColor('cyan').defaultTag).toBe('Cyan')
    expect(getWorkoutColor('lime').defaultTag).toBe('Lime')
    expect(benchEntry?.sets[0]).toMatchObject({
      weightKg: 60,
      reps: 8,
      setType: 'warmup',
      isWarmup: true,
      rir: 4,
      note: 'Bien echauffe',
    })
    expect(benchEntry?.sets[1].setType).toBe('working')

    syncCustomExercisesRegistry(parsed.newCustomExercises)
    try {
      const exported = exportLogsToCsv(parsed.workouts)
      expect(exported).toContain('Développé couché barre')
      expect(exported).toContain('Custom Viking Press')
      expect(exported).toContain('warmup')
      expect(exported).toContain('dropset')
    } finally {
      syncCustomExercisesRegistry([])
    }
  })

  it('escapes formula-injection prefixes on export while keeping pure numbers intact', () => {
    const workout = makeWorkout({
      id: 'w-csv-sec',
      title: '=HYPERLINK("http://evil")',
      entries: [
        {
          exerciseId: 'bench-press',
          sets: [
            { id: 's1', weightKg: 80, reps: 5, note: '+cmd|calc' },
            { id: 's2', weightKg: 80, reps: 5, note: '-1+1' },
            { id: 's3', weightKg: 80, reps: 5, note: '@SUM(A1:A2)' },
            { id: 's4', weightKg: 80, reps: 5, note: '\tleading-tab' },
            { id: 's5', weightKg: 80, reps: 5, note: '-5' },
          ],
        },
      ],
    })
    const exported = exportLogsToCsv([workout])
    expect(exported).toContain(`"'=HYPERLINK(""http://evil"")"`)
    expect(exported).toContain(`'+cmd|calc`)
    expect(exported).toContain(`'-1+1`)
    expect(exported).toContain(`'@SUM(A1:A2)`)
    expect(exported).toContain(`'\tleading-tab`)
    expect(exported).toContain(',-5,')
    expect(exported).not.toContain(`'-5`)
  })

  it('rejects CSV imports larger than 5 MB', () => {
    const oversized = 'Date,Exercise,Weight,Reps\n' + 'a'.repeat(5 * 1024 * 1024 + 1)
    expect(() => parseStrengthLogCsv(oversized)).toThrow(/5\s*(Mo|MB)/i)
  })
})

describe('statsEngine — Warm-up PR Inclusion, 1RM Formulas & Yearly Report', () => {
  it('includes warm-up sets in exercise records, PR hits and workout highlights (rule A2)', () => {
    const older = makeWorkout({
      id: 'w-old',
      startedAt: '2026-10-01T10:00:00.000Z',
      entries: [
        {
          exerciseId: 'bench-press',
          sets: [{ id: 's-old', weightKg: 90, reps: 5, setType: 'working' }],
        },
      ],
    })
    const newerWithWarmupPr = makeWorkout({
      id: 'w-new',
      startedAt: '2026-11-15T10:00:00.000Z',
      entries: [
        {
          exerciseId: 'bench-press',
          sets: [
            {
              id: 's-wu-pr',
              weightKg: 110,
              reps: 1,
              setType: 'warmup',
              isWarmup: true,
            },
            { id: 's-w1', weightKg: 85, reps: 5, setType: 'working' },
          ],
        },
      ],
    })

    const records = computeExerciseRecordsTable(
      [older, newerWithWarmupPr],
      'bench-press',
      'weight',
    )
    expect(records.some((r) => r.primaryValue === 110)).toBe(true)

    const hits = computeAllPrHits([older, newerWithWarmupPr])
    expect(hits.some((h) => h.workoutId === 'w-new' && h.weightKg === 110)).toBe(
      true,
    )

    const highlights = computeWorkoutHighlights(newerWithWarmupPr, [
      older,
      newerWithWarmupPr,
    ])
    expect(highlights.some((h) => h.valueLabel.includes('110 kg'))).toBe(true)
  })

  it('supports switching between Epley and Brzycki 1RM formulas', () => {
    expect(estimateOneRepMax(100, 10, 'epley')).toBe(133.3)
    expect(estimateOneRepMax(100, 10, 'brzycki')).toBe(133.3)

    syncOneRmFormula('brzycki')
    expect(estimateOneRepMax(100, 5)).toBe(112.5)
    syncOneRmFormula('epley')
    expect(estimateOneRepMax(100, 5)).toBe(116.7)
  })

  it('computes yearly reports and available years', () => {
    const w2025 = makeWorkout({
      id: 'w-2025',
      startedAt: '2025-12-01T10:00:00.000Z',
    })
    const w2026 = makeWorkout({
      id: 'w-2026',
      startedAt: '2026-05-10T10:00:00.000Z',
    })

    expect(getAvailableReportYears([w2025, w2026])).toEqual([2026, 2025])
    const report2026 = computeYearlyReport([w2025, w2026], 2026)
    expect(report2026.label).toBe('Année 2026')
    expect(report2026.current.workouts).toBe(1)
    expect(report2026.previous.workouts).toBe(1)
  })

  it('applies secondary muscle weighting and warmup round-off steps', () => {
    const ramp125 = computeWarmupRamp(100, 20, 1.25)
    expect(ramp125[1].weightKg).toBe(65)

    const logs = [makeWorkout()]
    syncSecondaryMuscleWeight(1)
    const fullSec = computeMuscleBreakdown(logs)
    const tricepsFull = fullSec.find((m) => m.muscle === 'triceps')
    expect(tricepsFull?.effectiveSets).toBe(2)

    syncSecondaryMuscleWeight(0)
    const zeroSec = computeMuscleBreakdown(logs)
    const tricepsZero = zeroSec.find((m) => m.muscle === 'triceps')
    expect(tricepsZero?.effectiveSets).toBe(0)

    syncSecondaryMuscleWeight(0.5)
  })

  it('computes RPE 1RM estimates, max attempt warmup, DOTS/IPF points and daily nutrition', () => {
    const rpeEst = computeRpeEstimation(100, 5, 8) // 5 reps @ RPE 8 (2 RIR) ~ 7 eff reps ~ 81.1%
    expect(rpeEst.estimated1RM).toBeCloseTo(123.3, 0)
    expect(rpeEst.matrix).toHaveLength(9)

    const maxRamp = computeMaxAttemptWarmup(140, 20, 2.5)
    expect(maxRamp).toHaveLength(6)
    expect(maxRamp[0].weightKg).toBe(20)
    expect(maxRamp[5].weightKg).toBe(132.5)

    const attempts = computeMeetAttempts(140, 2.5)
    expect(attempts).toEqual({ openerKg: 127.5, secondKg: 135, thirdKg: 140 })

    const scores = computeStrengthScores(550, 80, 'male')
    expect(scores.dots).toBeGreaterThan(350)
    expect(scores.ipfGlPoints).toBeGreaterThan(70)
    expect(scores.bodyweightRatio).toBe(6.88)

    const nutrition = computeDailyNutrition({
      weightKg: 78,
      heightCm: 178,
      ageYears: 24,
      sex: 'male',
      activityFactor: 1.55,
    })
    expect(nutrition.maintenanceKcal).toBeGreaterThan(2500)
    expect(nutrition.proteinOptimalG).toBe(156)
  })

  it('parses rest timer keypad digits and computes countdown/count-up progress', () => {
    expect(formatRestMMSS(180)).toBe('03:00')
    expect(formatRestMMSS(95)).toBe('01:35')
    expect(formatRestMMSS(0)).toBe('00:00')

    expect(parseKeypadDigitsToSeconds('300')).toBe(180)
    expect(parseKeypadDigitsToSeconds('130')).toBe(90)
    expect(parseKeypadDigitsToSeconds('45')).toBe(45)
    expect(parseKeypadDigitsToSeconds('1200')).toBe(720)
    expect(secondsToKeypadDisplay(150)).toEqual({ minutes: '02', seconds: '30' })

    // Countdown progress fills from 0 -> 1 as remaining decreases
    expect(computeRestTimerProgress(180, 180, false, false)).toBe(0)
    expect(computeRestTimerProgress(90, 180, false, true)).toBe(0.5)
    expect(computeRestTimerProgress(0, 180, false, true)).toBe(1)

    // Count-up progress fills from 0 -> 1 up to target duration
    expect(computeRestTimerProgress(0, 180, true, true)).toBe(0)
    expect(computeRestTimerProgress(90, 180, true, true)).toBe(0.5)
    expect(computeRestTimerProgress(240, 180, true, true)).toBe(1)
  })

  it('provides a large bilingual StrengthLog exercise database and switches cleanly FR <-> EN', () => {
    expect(EXERCISE_CATALOG.length).toBeGreaterThanOrEqual(390)

    syncCatalogLanguage('en')
    try {
      expect(getExerciseById('bench-press')?.name).toBe('Bench Press')
      expect(getExerciseById('lat-pulldown')?.name).toBe('Lat Pulldown')
      expect(getMuscleLabel('chest')).toBe('Chest')
      const allEn = getAllExercises()
      expect(allEn.some((e) => e.name === 'Bulgarian Split Squat')).toBe(true)
      expect(allEn.some((e) => e.name === 'Bayesian Curl')).toBe(true)
      expect(allEn.some((e) => e.name === 'Pendulum Squat')).toBe(true)
      expect(allEn.some((e) => e.name === 'Farmers Walk')).toBe(true)

      const bench = getExerciseById('bench-press')!
      // Bilingual search matches both French and English queries
      expect(matchesExerciseQuery(bench, 'bench')).toBe(true)
      expect(matchesExerciseQuery(bench, 'développé')).toBe(true)
      expect(matchesExerciseQuery(bench, 'chest')).toBe(true)
      expect(matchesExerciseQuery(bench, 'pectoraux')).toBe(true)
      // Multi-word, accent-insensitive and equipment-aware
      expect(matchesExerciseQuery(bench, 'Barbell Bench Press')).toBe(true)
      expect(matchesExerciseQuery(bench, 'developpe couche')).toBe(true)
      expect(matchesExerciseQuery(bench, 'couché barre')).toBe(true)
      expect(matchesExerciseQuery(bench, 'dumbbell bench')).toBe(false)
    } finally {
      syncCatalogLanguage('fr')
    }

    expect(getExerciseById('bench-press')?.name).toBe('Développé couché barre')
    expect(getMuscleLabel('chest')).toBe('Pectoraux')
  })
})
