import { getCatalogLanguage, getExerciseById, getMuscleLabel } from '@/data/exerciseCatalog'
import { getWorkoutColor } from '@/data/workoutColors'
import type { BodyMuscleId } from '@/features/stats/strengthlogBodyPaths'
import { formatFrenchNumber } from '@/lib/utils'
import { formatDate, newestFirst, oldestFirst, workoutTimeMs } from '../../../src/lib/logsOrder'
import { findExerciseEntry, mergeEntriesByExercise } from '../../../src/lib/workoutEntries'
import type {
  LoggedWorkout,
  OneRMFormula,
  SetLog,
  StatsPeriod,
  WorkoutColorToken,
} from '@/types/workout'

export type OverviewMetricId =
  | 'workouts'
  | 'lifted'
  | 'reps'
  | 'sets'
  | 'heaviest'
  | 'time'

export type OverviewCurveMode = 'cumulative' | 'per-session'

const PERIOD_DAYS: Record<StatsPeriod, number | null> = {
  '7d': 7,
  '28d': 28,
  '90d': 90,
  '1y': 365,
  all: null,
}

function loc(): string {
  return getCatalogLanguage() === 'en' ? 'en-US' : 'fr-FR'
}

function en(): boolean {
  return getCatalogLanguage() === 'en'
}

export const STATS_PERIOD_LABELS_EN: Record<StatsPeriod, string> = {
  '7d': 'Last 7 days',
  '28d': 'Last 28 days',
  '90d': 'Last 90 days',
  '1y': 'This year',
  all: 'All time',
}

export const STATS_PERIOD_LABELS: Record<StatsPeriod, string> = {
  '7d': '7 derniers jours',
  '28d': '28 derniers jours',
  '90d': '90 derniers jours',
  '1y': 'Cette année',
  all: 'Depuis le début',
}

export function getStatsPeriodLabel(period: StatsPeriod): string {
  return en() ? STATS_PERIOD_LABELS_EN[period] : STATS_PERIOD_LABELS[period]
}

let activeOneRmFormula: OneRMFormula = 'epley'
let activeWeekStartsOn: 'monday' | 'sunday' = 'monday'
let activeSecondaryMuscleWeight: 0 | 0.5 | 1 = 0.5

export function syncOneRmFormula(formula: OneRMFormula) {
  activeOneRmFormula = formula
}

export function syncWeekStartsOn(start: 'monday' | 'sunday') {
  activeWeekStartsOn = start
}

export function syncSecondaryMuscleWeight(weight: 0 | 0.5 | 1) {
  activeSecondaryMuscleWeight = weight
}

function getWeekDayOffset(date: Date, weekStartsOn = activeWeekStartsOn): number {
  return weekStartsOn === 'sunday' ? date.getDay() : (date.getDay() + 6) % 7
}

export function isWarmupSet(set: SetLog): boolean {
  return set.setType === 'warmup' || Boolean(set.isWarmup)
}

export function estimateOneRepMax(
  weightKg: number,
  reps: number,
  formula: OneRMFormula = activeOneRmFormula,
): number {
  if (weightKg <= 0 || reps <= 0) return 0
  if (reps === 1) return weightKg
  if (formula === 'brzycki' && reps < 37) {
    return Math.round(weightKg * (36 / (37 - reps)) * 10) / 10
  }
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10
}

export function formatDurationMinutes(totalMinutes: number): string {
  const rounded = Math.max(0, Math.round(totalMinutes))
  const h = Math.floor(rounded / 60)
  const m = rounded % 60
  return `${h}h${m.toString().padStart(2, '0')}`
}

export interface WorkoutTotals {
  exercisesCount: number
  sets: number
  reps: number
  liftedKg: number
  heaviestKg: number
  averageWeightKg: number
  durationMinutes: number
}

export function computeWorkoutTotals(workout: LoggedWorkout): WorkoutTotals {
  let sets = 0
  let reps = 0
  let liftedKg = 0
  let heaviestKg = 0

  for (const entry of workout.entries) {
    for (const s of entry.sets) {
      if (isWarmupSet(s)) continue
      sets += 1
      reps += s.reps
      liftedKg += s.reps * s.weightKg
      if (s.weightKg > heaviestKg) heaviestKg = s.weightKg
    }
  }

  return {
    exercisesCount: workout.entries.length,
    sets,
    reps,
    liftedKg: Math.round(liftedKg),
    heaviestKg,
    averageWeightKg: reps > 0 ? Math.round((liftedKg / reps) * 10) / 10 : 0,
    durationMinutes: workout.durationMinutes,
  }
}

export function filterLogsByPeriod(
  logs: LoggedWorkout[],
  period: StatsPeriod,
  referenceNow: Date = new Date(),
): { current: LoggedWorkout[]; previous: LoggedWorkout[] } {
  const days = PERIOD_DAYS[period]
  const endMs = referenceNow.getTime()

  const sorted = oldestFirst(logs)

  if (days === null) {
    return {
      current: sorted.filter((l) => workoutTimeMs(l) <= endMs),
      previous: [],
    }
  }

  const windowMs = days * 24 * 60 * 60 * 1000
  const startMs = endMs - windowMs
  const prevStartMs = startMs - windowMs

  return {
    current: sorted.filter((l) => {
      const t = workoutTimeMs(l)
      return t > startMs && t <= endMs
    }),
    previous: sorted.filter((l) => {
      const t = workoutTimeMs(l)
      return t > prevStartMs && t <= startMs
    }),
  }
}

export interface PeriodKpiSummary {
  workouts: number
  liftedKg: number
  reps: number
  sets: number
  heaviestKg: number
  durationMinutes: number
}

export function sumPeriodKpis(logs: LoggedWorkout[]): PeriodKpiSummary {
  let liftedKg = 0
  let reps = 0
  let sets = 0
  let heaviestKg = 0
  let durationMinutes = 0

  for (const w of logs) {
    const t = computeWorkoutTotals(w)
    liftedKg += t.liftedKg
    reps += t.reps
    sets += t.sets
    if (t.heaviestKg > heaviestKg) heaviestKg = t.heaviestKg
    durationMinutes += t.durationMinutes
  }

  return {
    workouts: logs.length,
    liftedKg: Math.round(liftedKg),
    reps,
    sets,
    heaviestKg,
    durationMinutes,
  }
}

export function formatDeltaLabel(
  current: number,
  previous: number,
  unitSuffix = '',
): { label: string; positive: boolean; neutral: boolean } {
  if (previous <= 0 && current <= 0) {
    return { label: 'stable', positive: false, neutral: true }
  }
  if (previous <= 0) {
    return { label: en() ? 'New' : 'Nouveau', positive: true, neutral: false }
  }
  const diff = current - previous
  const pct = Math.round((diff / previous) * 100)
  const sign = diff > 0 ? '+' : ''
  const formattedDiff =
    Math.abs(diff) >= 1000
      ? `${sign}${formatFrenchNumber(Math.round(diff))}`
      : `${sign}${Math.round(diff * 10) / 10}`
  return {
    label: `${formattedDiff}${unitSuffix} (${sign}${pct}%)`,
    positive: diff >= 0,
    neutral: diff === 0,
  }
}

export interface OverviewChartPoint {
  label: string
  current: number
  previous: number | null
}

function getWorkoutMetricValue(
  w: LoggedWorkout,
  metric: OverviewMetricId,
): number {
  const t = computeWorkoutTotals(w)
  switch (metric) {
    case 'workouts':
      return 1
    case 'lifted':
      return t.liftedKg
    case 'reps':
      return t.reps
    case 'sets':
      return t.sets
    case 'heaviest':
      return t.heaviestKg
    case 'time':
      return t.durationMinutes
  }
}

function buildBuckets(
  logs: LoggedWorkout[],
  startMs: number,
  endMs: number,
  bucketCount: number,
  metric: OverviewMetricId,
  curveMode: OverviewCurveMode,
  includeLabels: boolean,
): Array<{ label: string; value: number }> {
  const span = Math.max(endMs - startMs, 1)
  const bucketSize = span / bucketCount
  const values = new Array<number>(bucketCount).fill(0)

  for (const w of logs) {
    const t = workoutTimeMs(w)
    const rawIdx = Math.floor((t - startMs) / bucketSize)
    const idx = Math.max(0, Math.min(bucketCount - 1, rawIdx))
    const val = getWorkoutMetricValue(w, metric)

    if (metric === 'heaviest') {
      values[idx] = Math.max(values[idx], val)
    } else {
      values[idx] += val
    }
  }

  if (curveMode === 'cumulative') {
    let running = 0
    for (let i = 0; i < values.length; i += 1) {
      if (metric === 'heaviest') {
        running = Math.max(running, values[i])
      } else {
        running += values[i]
      }
      values[i] = running
    }
  }

  return values.map((value, idx) => {
    let label = ''
    if (includeLabels) {
      const d = new Date(startMs + (idx + 0.5) * bucketSize)
      label = formatDate(d, loc(), {
        day: '2-digit',
        month: 'short',
      })
    }
    return { label, value }
  })
}

export function computeOverviewSeries(
  logs: LoggedWorkout[],
  period: StatsPeriod,
  metric: OverviewMetricId,
  curveMode: OverviewCurveMode,
  referenceNow: Date = new Date(),
): OverviewChartPoint[] {
  const { current, previous } = filterLogsByPeriod(logs, period, referenceNow)
  const days = PERIOD_DAYS[period]

  const endMs = referenceNow.getTime()
  const earliestMs =
    current.length > 0
      ? new Date(current[0].startedAt).getTime()
      : endMs - 30 * 24 * 60 * 60 * 1000
  const startMs =
    days !== null ? endMs - days * 24 * 60 * 60 * 1000 : earliestMs

  const bucketCount =
    period === '7d' ? 7 : period === '28d' ? 8 : period === '90d' ? 10 : 12

  const curBuckets = buildBuckets(
    current,
    startMs,
    endMs,
    bucketCount,
    metric,
    curveMode,
    true,
  )

  if (days === null || previous.length === 0) {
    return curBuckets.map((b) => ({
      label: b.label,
      current: b.value,
      previous: null,
    }))
  }

  const prevStartMs = startMs - days * 24 * 60 * 60 * 1000
  const prevBuckets = buildBuckets(
    previous,
    prevStartMs,
    startMs,
    bucketCount,
    metric,
    curveMode,
    false,
  )

  return curBuckets.map((b, idx) => ({
    label: b.label,
    current: b.value,
    previous: prevBuckets[idx]?.value ?? null,
  }))
}

export interface WorkoutAveragesSummary {
  exercisesPerWorkout: number
  setsPerWorkout: number
  repsPerWorkout: number
  avgWeightKg: number
  volumePerWorkoutKg: number
  durationPerWorkoutMin: number
}

export function computeWorkoutAverages(
  logs: LoggedWorkout[],
): WorkoutAveragesSummary {
  if (logs.length === 0) {
    return {
      exercisesPerWorkout: 0,
      setsPerWorkout: 0,
      repsPerWorkout: 0,
      avgWeightKg: 0,
      volumePerWorkoutKg: 0,
      durationPerWorkoutMin: 0,
    }
  }

  let totalExercises = 0
  let totalSets = 0
  let totalReps = 0
  let totalVolume = 0
  let totalDuration = 0

  for (const w of logs) {
    const t = computeWorkoutTotals(w)
    totalExercises += t.exercisesCount
    totalSets += t.sets
    totalReps += t.reps
    totalVolume += t.liftedKg
    totalDuration += t.durationMinutes
  }

  const n = logs.length
  return {
    exercisesPerWorkout: Math.round((totalExercises / n) * 10) / 10,
    setsPerWorkout: Math.round((totalSets / n) * 10) / 10,
    repsPerWorkout: Math.round((totalReps / n) * 10) / 10,
    avgWeightKg:
      totalReps > 0 ? Math.round((totalVolume / totalReps) * 10) / 10 : 0,
    volumePerWorkoutKg: Math.round(totalVolume / n),
    durationPerWorkoutMin: Math.round(totalDuration / n),
  }
}

export interface WeeklyAveragesSummary {
  workoutsPerWeek: number
  setsPerWeek: number
  repsPerWeek: number
  repsPerSet: number
  volumePerWeekTons: number
  durationPerWeekMin: number
}

export function computeWeeksSpan(
  logs: LoggedWorkout[],
  period: StatsPeriod,
  referenceNow: Date = new Date(),
): number {
  const days = PERIOD_DAYS[period]
  if (days !== null) {
    return days / 7
  }
  if (logs.length === 0) return 1
  const times = logs.map((l) => workoutTimeMs(l))
  const minT = Math.min(...times)
  return Math.max(
    1,
    (referenceNow.getTime() - minT) / (7 * 24 * 60 * 60 * 1000),
  )
}

export function getEarliestWorkoutLabel(logs: LoggedWorkout[]): string | null {
  if (logs.length === 0) return null
  const minT = Math.min(...logs.map((l) => workoutTimeMs(l)))
  return formatDate(new Date(minT), loc(), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function computeWeeklyAverages(
  logs: LoggedWorkout[],
  period: StatsPeriod,
  referenceNow: Date = new Date(),
): WeeklyAveragesSummary {
  if (logs.length === 0) {
    return {
      workoutsPerWeek: 0,
      setsPerWeek: 0,
      repsPerWeek: 0,
      repsPerSet: 0,
      volumePerWeekTons: 0,
      durationPerWeekMin: 0,
    }
  }

  const weeks = computeWeeksSpan(logs, period, referenceNow)

  const kpis = sumPeriodKpis(logs)
  return {
    workoutsPerWeek: Math.round((kpis.workouts / weeks) * 10) / 10,
    setsPerWeek: Math.round((kpis.sets / weeks) * 10) / 10,
    repsPerWeek: Math.round((kpis.reps / weeks) * 10) / 10,
    repsPerSet:
      kpis.sets > 0 ? Math.round((kpis.reps / kpis.sets) * 10) / 10 : 0,
    volumePerWeekTons: Math.round((kpis.liftedKg / 1000 / weeks) * 10) / 10,
    durationPerWeekMin: Math.round(kpis.durationMinutes / weeks),
  }
}

export interface MuscleBreakdownItem {
  muscle: BodyMuscleId
  label: string
  exerciseCount: number
  primarySets: number
  secondarySets: number
  effectiveSets: number
  tonnageKg: number
  exercises: Array<{
    exerciseId: string
    name: string
    role: 'primary' | 'secondary'
    sets: number
  }>
}

export function computeMuscleBreakdown(
  logs: LoggedWorkout[],
): MuscleBreakdownItem[] {
  const map = new Map<
    BodyMuscleId,
    {
      muscle: BodyMuscleId
      primarySets: number
      secondarySets: number
      tonnageKg: number
      exerciseRoles: Map<
        string,
        { name: string; role: 'primary' | 'secondary'; sets: number }
      >
    }
  >()

  const touch = (muscle: BodyMuscleId) => {
    let entry = map.get(muscle)
    if (!entry) {
      entry = {
        muscle,
        primarySets: 0,
        secondarySets: 0,
        tonnageKg: 0,
        exerciseRoles: new Map(),
      }
      map.set(muscle, entry)
    }
    return entry
  }

  for (const w of logs) {
    for (const exEntry of w.entries) {
      const def = getExerciseById(exEntry.exerciseId)
      if (!def) continue
      const workingSets = exEntry.sets.filter((s) => !s.isWarmup)
      if (workingSets.length === 0) continue

      const setsCount = workingSets.length
      const exVolume = workingSets.reduce(
        (acc, s) => acc + s.reps * s.weightKg,
        0,
      )

      for (const m of def.primaryMuscles) {
        const item = touch(m)
        item.primarySets += setsCount
        item.tonnageKg += exVolume
        const prev = item.exerciseRoles.get(def.id)
        item.exerciseRoles.set(def.id, {
          name: def.name,
          role: 'primary',
          sets: (prev?.sets ?? 0) + setsCount,
        })
      }

      for (const m of def.secondaryMuscles) {
        const item = touch(m)
        item.secondarySets += setsCount
        item.tonnageKg += exVolume * activeSecondaryMuscleWeight
        if (!item.exerciseRoles.has(def.id)) {
          item.exerciseRoles.set(def.id, {
            name: def.name,
            role: 'secondary',
            sets: setsCount,
          })
        } else {
          const prev = item.exerciseRoles.get(def.id)!
          if (prev.role === 'secondary') {
            prev.sets += setsCount
          }
        }
      }
    }
  }

  return Array.from(map.values())
    .map((item) => ({
      muscle: item.muscle,
      label: getMuscleLabel(item.muscle),
      exerciseCount: item.exerciseRoles.size,
      primarySets: item.primarySets,
      secondarySets: item.secondarySets,
      effectiveSets:
        Math.round(
          (item.primarySets + item.secondarySets * activeSecondaryMuscleWeight) *
            10,
        ) / 10,
      tonnageKg: Math.round(item.tonnageKg),
      exercises: Array.from(item.exerciseRoles.entries()).map(
        ([exerciseId, data]) => ({
          exerciseId,
          ...data,
        }),
      ),
    }))
    .sort((a, b) => b.effectiveSets - a.effectiveSets)
}

export interface MuscleBalanceSummary {
  pushSets: number
  pullSets: number
  quadSets: number
  posteriorSets: number
  upperPct: number
  lowerPct: number
  corePct: number
}

export function computeMuscleBalance(
  logs: LoggedWorkout[],
): MuscleBalanceSummary {
  let pushSets = 0
  let pullSets = 0
  let quadSets = 0
  let posteriorSets = 0
  let upper = 0
  let lower = 0
  let core = 0

  for (const w of logs) {
    for (const e of w.entries) {
      const def = getExerciseById(e.exerciseId)
      if (!def) continue
      const count = e.sets.filter((s) => !s.isWarmup).length
      if (count === 0) continue

      if (def.pattern === 'push') pushSets += count
      else if (def.pattern === 'pull') pullSets += count

      if (def.primaryMuscles.includes('quads')) quadSets += count
      if (
        def.primaryMuscles.includes('hamstrings') ||
        def.primaryMuscles.includes('glutes')
      ) {
        posteriorSets += count
      }

      if (def.pattern === 'push' || def.pattern === 'pull') upper += count
      else if (def.pattern === 'legs') lower += count
      else core += count
    }
  }

  const total = upper + lower + core || 1
  const upperPct = Math.round((upper / total) * 100)
  const lowerPct = Math.round((lower / total) * 100)
  const corePct = Math.max(0, 100 - upperPct - lowerPct)

  return {
    pushSets,
    pullSets,
    quadSets,
    posteriorSets,
    upperPct,
    lowerPct,
    corePct,
  }
}

export interface ColorDistributionItem {
  colorId: WorkoutColorToken
  hex: string
  label: string
  tag: string
  workoutsCount: number
  volumeKg: number
  percentage: number
}

export function computeColorDistribution(
  logs: LoggedWorkout[],
): ColorDistributionItem[] {
  if (logs.length === 0) return []
  const map = new Map<
    WorkoutColorToken,
    { workoutsCount: number; volumeKg: number }
  >()

  for (const w of logs) {
    const t = computeWorkoutTotals(w)
    const cur = map.get(w.colorId) ?? { workoutsCount: 0, volumeKg: 0 }
    cur.workoutsCount += 1
    cur.volumeKg += t.liftedKg
    map.set(w.colorId, cur)
  }

  return Array.from(map.entries())
    .map(([colorId, stats]) => {
      const meta = getWorkoutColor(colorId)
      return {
        colorId,
        hex: meta.hex,
        label: meta.label,
        tag: meta.defaultTag,
        workoutsCount: stats.workoutsCount,
        volumeKg: stats.volumeKg,
        percentage: Math.round((stats.workoutsCount / logs.length) * 100),
      }
    })
    .sort((a, b) => b.workoutsCount - a.workoutsCount)
}

export interface RepZoneBucket {
  id: 'strength' | 'hypertrophy' | 'endurance'
  label: string
  rangeLabel: string
  sets: number
  percentage: number
  color: string
}

export function computeRepZones(logs: LoggedWorkout[]): RepZoneBucket[] {
  let strength = 0
  let hypertrophy = 0
  let endurance = 0

  for (const w of logs) {
    for (const e of w.entries) {
      for (const s of e.sets) {
        if (s.isWarmup) continue
        if (s.reps <= 5) strength += 1
        else if (s.reps <= 12) hypertrophy += 1
        else endurance += 1
      }
    }
  }

  const total = strength + hypertrophy + endurance || 1
  return [
    {
      id: 'strength',
      label: en() ? 'Strength' : 'Force',
      rangeLabel: '1–5 reps',
      sets: strength,
      percentage: Math.round((strength / total) * 100),
      color: '#fb7185',
    },
    {
      id: 'hypertrophy',
      label: en() ? 'Hypertrophy' : 'Hypertrophie',
      rangeLabel: '6–12 reps',
      sets: hypertrophy,
      percentage: Math.round((hypertrophy / total) * 100),
      color: '#38bdf8',
    },
    {
      id: 'endurance',
      label: 'Endurance',
      rangeLabel: '13+ reps',
      sets: endurance,
      percentage: Math.max(
        0,
        100 -
          Math.round((strength / total) * 100) -
          Math.round((hypertrophy / total) * 100),
      ),
      color: '#34d399',
    },
  ]
}

export interface MonthlyDotCell {
  dateKey: string
  dayNumber: number
  inMonth: boolean
  isToday: boolean
  level: 0 | 1 | 2
  workout?: LoggedWorkout
}

export interface MonthlyDotCalendarData {
  monthKey: string
  label: string
  workoutsCount: number
  cells: MonthlyDotCell[]
}

/**
 * Construit les grilles calendrier mensuelles (Lundi -> Dimanche, 35 ou 42 cases)
 * pour le widget Bento à points blancs/gris.
 */
export function computeMonthlyDotCalendars(
  logs: LoggedWorkout[],
  monthsCount = 3,
  referenceNow: Date = new Date(),
): MonthlyDotCalendarData[] {
  const byDate = new Map<string, LoggedWorkout>()
  for (const w of logs) {
    byDate.set(w.startedAt.slice(0, 10), w)
  }

  const todayKey = `${referenceNow.getFullYear()}-${String(referenceNow.getMonth() + 1).padStart(2, '0')}-${String(referenceNow.getDate()).padStart(2, '0')}`
  const results: MonthlyDotCalendarData[] = []

  for (let offset = monthsCount - 1; offset >= 0; offset -= 1) {
    const firstOfMonth = new Date(
      referenceNow.getFullYear(),
      referenceNow.getMonth() - offset,
      1,
    )
    const year = firstOfMonth.getFullYear()
    const monthIdx = firstOfMonth.getMonth()
    const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`
    const rawLabel = formatDate(firstOfMonth, loc(), { month: 'long' })
    const label = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1)

    const startOffset = getWeekDayOffset(firstOfMonth) // 0=début de semaine .. 6=fin de semaine
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate()
    const totalCells = startOffset + daysInMonth > 35 ? 42 : 35

    const cells: MonthlyDotCell[] = []
    let workoutsCount = 0

    for (let i = 0; i < totalCells; i += 1) {
      const cellDate = new Date(year, monthIdx, 1 - startOffset + i)
      const yyyy = cellDate.getFullYear()
      const mm = String(cellDate.getMonth() + 1).padStart(2, '0')
      const dd = String(cellDate.getDate()).padStart(2, '0')
      const dateKey = `${yyyy}-${mm}-${dd}`
      const inMonth = cellDate.getMonth() === monthIdx
      const hit = inMonth ? byDate.get(dateKey) : undefined
      if (hit) workoutsCount += 1

      cells.push({
        dateKey,
        dayNumber: cellDate.getDate(),
        inMonth,
        isToday: dateKey === todayKey,
        level: hit ? 2 : 0,
        workout: hit,
      })
    }

    results.push({
      monthKey,
      label,
      workoutsCount,
      cells,
    })
  }

  return results
}

export interface ConsistencyWeekRow {
  weekLabel: string
  days: Array<{
    dateKey: string
    colorHex: string | null
    workoutTitle?: string
  }>
}

export function computeConsistencyGrid(
  logs: LoggedWorkout[],
  weeksCount = 12,
  referenceNow: Date = new Date(),
): {
  weeks: ConsistencyWeekRow[]
  activeDaysCount: number
  currentStreakWeeks: number
} {
  const byDate = new Map<string, LoggedWorkout>()
  for (const w of logs) {
    const key = w.startedAt.slice(0, 10)
    byDate.set(key, w)
  }

  // Trouver le début de la semaine de référence
  const ref = new Date(referenceNow)
  ref.setHours(0, 0, 0, 0)
  const dayOfWeek = getWeekDayOffset(ref)
  const currentMonday = new Date(ref)
  currentMonday.setDate(ref.getDate() - dayOfWeek)

  const weeks: ConsistencyWeekRow[] = []
  let activeDaysCount = 0

  for (let wIdx = weeksCount - 1; wIdx >= 0; wIdx -= 1) {
    const monday = new Date(currentMonday)
    monday.setDate(currentMonday.getDate() - wIdx * 7)
    const weekLabel = formatDate(monday, loc(), {
      day: '2-digit',
      month: 'short',
    })

    const days: ConsistencyWeekRow['days'] = []
    for (let d = 0; d < 7; d += 1) {
      const cur = new Date(monday)
      cur.setDate(monday.getDate() + d)
      const yyyy = cur.getFullYear()
      const mm = String(cur.getMonth() + 1).padStart(2, '0')
      const dd = String(cur.getDate()).padStart(2, '0')
      const key = `${yyyy}-${mm}-${dd}`
      const hit = byDate.get(key)
      if (hit) activeDaysCount += 1
      days.push({
        dateKey: key,
        colorHex: hit ? getWorkoutColor(hit.colorId).hex : null,
        workoutTitle: hit?.title,
      })
    }
    weeks.push({ weekLabel, days })
  }

  let currentStreakWeeks = 0
  for (let i = weeks.length - 1; i >= 0; i -= 1) {
    const hasTraining = weeks[i].days.some((d) => d.colorHex !== null)
    if (hasTraining) currentStreakWeeks += 1
    else break
  }

  return { weeks, activeDaysCount, currentStreakWeeks }
}

export interface WeeklyVolumeStackedPoint {
  weekLabel: string
  totalVolume: number
  totalWorkouts: number
  densityKgPerMin: number
  byColor: Partial<Record<WorkoutColorToken, number>>
}

export function computeWeeklyStackedHistory(
  logs: LoggedWorkout[],
  weeksCount = 10,
  referenceNow: Date = new Date(),
): WeeklyVolumeStackedPoint[] {
  const ref = new Date(referenceNow)
  ref.setHours(0, 0, 0, 0)
  const dayOfWeek = getWeekDayOffset(ref)
  const currentMonday = new Date(ref)
  currentMonday.setDate(ref.getDate() - dayOfWeek)

  const buckets: WeeklyVolumeStackedPoint[] = []
  for (let wIdx = weeksCount - 1; wIdx >= 0; wIdx -= 1) {
    const start = new Date(currentMonday)
    start.setDate(currentMonday.getDate() - wIdx * 7)
    const end = new Date(start)
    end.setDate(start.getDate() + 7)

    const inWeek = logs.filter((l) => {
      const t = workoutTimeMs(l)
      return t >= start.getTime() && t < end.getTime()
    })

    const byColor: Partial<Record<WorkoutColorToken, number>> = {}
    let totalVolume = 0
    let totalMinutes = 0

    for (const w of inWeek) {
      const t = computeWorkoutTotals(w)
      totalVolume += t.liftedKg
      totalMinutes += w.durationMinutes
      byColor[w.colorId] = (byColor[w.colorId] ?? 0) + t.liftedKg
    }

    buckets.push({
      weekLabel: formatDate(start, loc(), {
        day: '2-digit',
        month: 'short',
      }),
      totalVolume,
      totalWorkouts: inWeek.length,
      densityKgPerMin:
        totalMinutes > 0 ? Math.round(totalVolume / totalMinutes) : 0,
      byColor,
    })
  }

  return buckets
}

export interface ExerciseSessionPoint {
  dateLabel: string
  isoDate: string
  estimated1RM: number
  maxWeightKg: number
  avgWeightKg: number
  volumeKg: number
  totalSets: number
  totalReps: number
}

export interface RepMaxEntry {
  targetReps: number
  bestWeightKg: number
  achievedDate: string | null
}

export interface ExerciseScatterPoint {
  reps: number
  weightKg: number
  isRecent: boolean
  dateLabel: string
}

export interface ExerciseStatsSummary {
  exerciseId: string
  sessionsCount: number
  best1RM: number
  bestWeightKg: number
  bestVolumeSessionKg: number
  totalLifetimeVolumeKg: number
  sessions: ExerciseSessionPoint[]
  repMaxLadder: RepMaxEntry[]
  scatterPoints: ExerciseScatterPoint[]
}

export function computeExerciseStats(
  logs: LoggedWorkout[],
  exerciseId: string,
  referenceNow: Date = new Date(),
): ExerciseStatsSummary {
  const sorted = oldestFirst(logs)

  const sessions: ExerciseSessionPoint[] = []
  const repMaxTargets = [1, 3, 5, 8, 10, 12]
  const repMaxMap = new Map<
    number,
    { bestWeightKg: number; achievedDate: string | null }
  >(repMaxTargets.map((r) => [r, { bestWeightKg: 0, achievedDate: null }]))

  const scatterPoints: ExerciseScatterPoint[] = []
  const recentCutoffMs =
    referenceNow.getTime() - 28 * 24 * 60 * 60 * 1000

  let best1RM = 0
  let bestWeightKg = 0
  let bestVolumeSessionKg = 0
  let totalLifetimeVolumeKg = 0

  for (const w of sorted) {
    const entry = findExerciseEntry(w.entries, exerciseId)
    if (!entry) continue
    const validSets = entry.sets.filter((s) => s.reps > 0)
    if (validSets.length === 0) continue

    const dateObj = new Date(w.startedAt)
    const dateLabel = formatDate(dateObj, loc(), {
      day: '2-digit',
      month: 'short',
    })
    const isRecent = dateObj.getTime() >= recentCutoffMs

    let sessMax1RM = 0
    let sessMaxWeight = 0
    let sessVolume = 0
    let sessReps = 0
    let workingCount = 0

    for (const s of validSets) {
      // Échauffements inclus dans les records/PRs (règle utilisateur A2)
      const est = estimateOneRepMax(s.weightKg, s.reps)
      if (est > sessMax1RM) sessMax1RM = est
      if (s.weightKg > sessMaxWeight) sessMaxWeight = s.weightKg

      for (const target of repMaxTargets) {
        if (s.reps >= target) {
          const cur = repMaxMap.get(target)!
          if (s.weightKg > cur.bestWeightKg) {
            cur.bestWeightKg = s.weightKg
            cur.achievedDate = dateLabel
          }
        }
      }

      if (!isWarmupSet(s)) {
        workingCount += 1
        sessVolume += s.weightKg * s.reps
        sessReps += s.reps
        scatterPoints.push({
          reps: s.reps,
          weightKg: s.weightKg,
          isRecent,
          dateLabel,
        })
      }
    }

    if (sessMax1RM > best1RM) best1RM = sessMax1RM
    if (sessMaxWeight > bestWeightKg) bestWeightKg = sessMaxWeight
    if (sessVolume > bestVolumeSessionKg) bestVolumeSessionKg = sessVolume
    totalLifetimeVolumeKg += sessVolume

    sessions.push({
      dateLabel,
      isoDate: w.startedAt,
      estimated1RM: sessMax1RM,
      maxWeightKg: sessMaxWeight,
      avgWeightKg:
        sessReps > 0 ? Math.round((sessVolume / sessReps) * 10) / 10 : 0,
      volumeKg: Math.round(sessVolume),
      totalSets: workingCount > 0 ? workingCount : validSets.length,
      totalReps: sessReps,
    })
  }

  return {
    exerciseId,
    sessionsCount: sessions.length,
    best1RM,
    bestWeightKg,
    bestVolumeSessionKg: Math.round(bestVolumeSessionKg),
    totalLifetimeVolumeKg: Math.round(totalLifetimeVolumeKg),
    sessions,
    repMaxLadder: repMaxTargets.map((targetReps) => ({
      targetReps,
      ...repMaxMap.get(targetReps)!,
    })),
    scatterPoints,
  }
}

export interface WorkoutHighlightPR {
  exerciseId: string
  exerciseName: string
  type: '1RM' | 'Poids max'
  valueLabel: string
}

interface ExerciseBest {
  weightKg: number
  oneRm: number
}

/** Raises the bests of each exercise with the sets of a workout. */
function addToBests(bests: Map<string, ExerciseBest>, workout: LoggedWorkout) {
  for (const e of workout.entries) {
    let best = bests.get(e.exerciseId)
    for (const s of e.sets) {
      if (s.reps <= 0) continue
      if (!best) {
        best = { weightKg: 0, oneRm: 0 }
        bests.set(e.exerciseId, best)
      }
      const est = estimateOneRepMax(s.weightKg, s.reps)
      if (est > best.oneRm) best.oneRm = est
      if (s.weightKg > best.weightKg) best.weightKg = s.weightKg
    }
  }
}

function highlightsAgainst(
  targetWorkout: LoggedWorkout,
  priorBests: Map<string, ExerciseBest>,
): WorkoutHighlightPR[] {
  const highlights: WorkoutHighlightPR[] = []

  for (const entry of mergeEntriesByExercise(targetWorkout.entries)) {
    const validSets = entry.sets.filter((s) => s.reps > 0)
    if (validSets.length === 0) continue
    const def = getExerciseById(entry.exerciseId)
    if (!def) continue

    const prior = priorBests.get(entry.exerciseId)
    const priorBest1RM = prior?.oneRm ?? 0
    const priorBestWeight = prior?.weightKg ?? 0

    let bestSetForWeight: SetLog | null = null
    let bestSession1RM = 0
    for (const s of validSets) {
      if (!bestSetForWeight || s.weightKg > bestSetForWeight.weightKg) {
        bestSetForWeight = s
      }
      const est = estimateOneRepMax(s.weightKg, s.reps)
      if (est > bestSession1RM) bestSession1RM = est
    }

    if (
      bestSetForWeight &&
      (priorBestWeight === 0 || bestSetForWeight.weightKg > priorBestWeight)
    ) {
      highlights.push({
        exerciseId: def.id,
        exerciseName: def.name,
        type: 'Poids max',
        valueLabel: `${bestSetForWeight.weightKg} kg × ${bestSetForWeight.reps}`,
      })
    } else if (priorBest1RM > 0 && bestSession1RM > priorBest1RM) {
      highlights.push({
        exerciseId: def.id,
        exerciseName: def.name,
        type: '1RM',
        valueLabel: `${bestSession1RM} kg est.`,
      })
    }
  }

  return highlights
}

/** Détecte les PRs battus lors d'une séance précise par rapport aux séances antérieures */
export function computeWorkoutHighlights(
  targetWorkout: LoggedWorkout,
  allLogs: LoggedWorkout[],
): WorkoutHighlightPR[] {
  const targetTime = workoutTimeMs(targetWorkout)
  const bests = new Map<string, ExerciseBest>()
  for (const l of allLogs) {
    if (l.id !== targetWorkout.id && workoutTimeMs(l) < targetTime) addToBests(bests, l)
  }
  return highlightsAgainst(targetWorkout, bests)
}

/** Total of computeWorkoutHighlights over some workouts, in one pass over the history. */
function countHighlights(workouts: LoggedWorkout[], allLogs: LoggedWorkout[]): number {
  const wanted = new Set(workouts)
  const ordered = oldestFirst(allLogs)
  const bests = new Map<string, ExerciseBest>()
  let count = 0
  let added = 0
  for (const w of ordered) {
    if (!wanted.has(w)) continue
    // Only strictly earlier workouts count as "before".
    while (added < ordered.length && workoutTimeMs(ordered[added]) < workoutTimeMs(w)) {
      addToBests(bests, ordered[added])
      added += 1
    }
    count += highlightsAgainst(w, bests).length
  }
  return count
}

export interface MonthlyReportSummary {
  monthKey: string
  label: string
  current: PeriodKpiSummary
  previous: PeriodKpiSummary
  topExercises: Array<{
    exerciseId: string
    name: string
    sessions: number
    sets: number
    volumeKg: number
  }>
  colorBreakdown: ColorDistributionItem[]
  prsHitCount: number
}

export function getAvailableReportMonths(
  logs: LoggedWorkout[],
): Array<{ key: string; label: string }> {
  const keys = new Set<string>()
  for (const w of logs) {
    keys.add(w.startedAt.slice(0, 7))
  }
  return Array.from(keys)
    .sort((a, b) => b.localeCompare(a))
    .map((key) => {
      const [y, m] = key.split('-').map(Number)
      const label = formatDate(new Date(y, m - 1, 1), loc(), {
        month: 'long',
        year: 'numeric',
      })
      return {
        key,
        label: label.charAt(0).toUpperCase() + label.slice(1),
      }
    })
}

function buildPeriodicReport(
  key: string,
  label: string,
  periodLogs: LoggedWorkout[],
  prevLogs: LoggedWorkout[],
  allLogs: LoggedWorkout[],
): MonthlyReportSummary {
  const exMap = new Map<
    string,
    { name: string; sessions: number; sets: number; volumeKg: number }
  >()
  const prsHitCount = countHighlights(periodLogs, allLogs)

  for (const w of periodLogs) {
    for (const e of mergeEntriesByExercise(w.entries)) {
      const def = getExerciseById(e.exerciseId)
      if (!def) continue
      const working = e.sets.filter((s) => !isWarmupSet(s))
      const vol = working.reduce((acc, s) => acc + s.reps * s.weightKg, 0)
      const cur = exMap.get(def.id) ?? {
        name: def.name,
        sessions: 0,
        sets: 0,
        volumeKg: 0,
      }
      cur.sessions += 1
      cur.sets += working.length
      cur.volumeKg += Math.round(vol)
      exMap.set(def.id, cur)
    }
  }

  return {
    monthKey: key,
    label,
    current: sumPeriodKpis(periodLogs),
    previous: sumPeriodKpis(prevLogs),
    topExercises: Array.from(exMap.entries())
      .map(([exerciseId, val]) => ({ exerciseId, ...val }))
      .sort((a, b) => b.sessions - a.sessions || b.volumeKg - a.volumeKg)
      .slice(0, 5),
    colorBreakdown: computeColorDistribution(periodLogs),
    prsHitCount,
  }
}

export function computeMonthlyReport(
  logs: LoggedWorkout[],
  monthKey: string,
): MonthlyReportSummary {
  const [year, month] = monthKey.split('-').map(Number)
  const prevDate = new Date(year, month - 2, 1)
  const prevKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`

  const monthLogs = logs.filter((l) => l.startedAt.startsWith(monthKey))
  const prevLogs = logs.filter((l) => l.startedAt.startsWith(prevKey))

  const labelRaw = formatDate(new Date(year, month - 1, 1), loc(), {
    month: 'long',
    year: 'numeric',
  })

  return buildPeriodicReport(
    monthKey,
    labelRaw.charAt(0).toUpperCase() + labelRaw.slice(1),
    monthLogs,
    prevLogs,
    logs,
  )
}

export function getAvailableReportYears(logs: LoggedWorkout[]): number[] {
  const yrs = new Set<number>()
  for (const w of logs) yrs.add(new Date(w.startedAt).getFullYear())
  return Array.from(yrs).sort((a, b) => b - a)
}

export function computeYearlyReport(
  logs: LoggedWorkout[],
  year: number,
): MonthlyReportSummary {
  const yearPrefix = `${year}-`
  const prevPrefix = `${year - 1}-`
  return buildPeriodicReport(
    String(year),
    en() ? `Year ${year}` : `Année ${year}`,
    logs.filter((l) => l.startedAt.startsWith(yearPrefix)),
    logs.filter((l) => l.startedAt.startsWith(prevPrefix)),
    logs,
  )
}

export type VolumeGranularity = 'day' | 'week' | 'month' | 'year'

export interface VolumeTrendPoint {
  key: string
  label: string
  fullDateLabel: string
  dataPointKg: number
  trendLineKg: number
  workoutsCount: number
  workoutTitles: string[]
}

function getMondayKey(d: Date): { key: string; label: string; full: string } {
  const copy = new Date(d)
  copy.setHours(0, 0, 0, 0)
  const dow = (copy.getDay() + 6) % 7
  copy.setDate(copy.getDate() - dow)
  const key = `${copy.getFullYear()}-${String(copy.getMonth() + 1).padStart(2, '0')}-${String(copy.getDate()).padStart(2, '0')}`
  const label = formatDate(copy, loc(), {
    day: '2-digit',
    month: 'short',
  })
  return { key, label, full: en()
      ? `Week of ${label} ${copy.getFullYear()}`
      : `Sem. du ${label} ${copy.getFullYear()}` }
}

/**
 * Calcule la série de volume en kg avec vraies dates (Data points)
 * et une courbe de tendance lissée par moyenne mobile (Trend line).
 */
export function computeVolumeTrendSeries(
  logs: LoggedWorkout[],
  period: StatsPeriod,
  granularity: VolumeGranularity,
  referenceNow: Date = new Date(),
): VolumeTrendPoint[] {
  const scoped = filterLogsByPeriod(logs, period, referenceNow).current
  if (scoped.length === 0) return []

  const groups = new Map<
    string,
    {
      label: string
      fullDateLabel: string
      volumeKg: number
      workoutsCount: number
      titles: string[]
      sortTs: number
    }
  >()

  for (const w of scoped) {
    const d = new Date(w.startedAt)
    const totals = computeWorkoutTotals(w)
    let key = ''
    let label = ''
    let fullDateLabel = ''

    if (granularity === 'day') {
      key = w.startedAt.slice(0, 10)
      label = formatDate(d, loc(), { day: '2-digit', month: 'short' })
      fullDateLabel = formatDate(d, loc(), {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    } else if (granularity === 'week') {
      const m = getMondayKey(d)
      key = m.key
      label = m.label
      fullDateLabel = m.full
    } else if (granularity === 'month') {
      key = w.startedAt.slice(0, 7)
      const raw = formatDate(d, loc(), { month: 'short', year: '2-digit' })
      label = raw.charAt(0).toUpperCase() + raw.slice(1)
      fullDateLabel = formatDate(d, loc(), {
        month: 'long',
        year: 'numeric',
      })
    } else {
      key = String(d.getFullYear())
      label = key
      fullDateLabel = en() ? `Year ${key}` : `Année ${key}`
    }

    const cur = groups.get(key)
    if (!cur) {
      groups.set(key, {
        label,
        fullDateLabel,
        volumeKg: totals.liftedKg,
        workoutsCount: 1,
        titles: [w.title],
        sortTs: d.getTime(),
      })
    } else {
      cur.volumeKg += totals.liftedKg
      cur.workoutsCount += 1
      if (!cur.titles.includes(w.title)) cur.titles.push(w.title)
    }
  }

  const ordered = Array.from(groups.entries())
    .sort((a, b) => a[1].sortTs - b[1].sortTs)
    .map(([key, g]) => ({ key, ...g }))

  const windowRadius = 2
  return ordered.map((item, idx) => {
    const start = Math.max(0, idx - windowRadius)
    const end = Math.min(ordered.length - 1, idx + windowRadius)
    let sum = 0
    let count = 0
    for (let i = start; i <= end; i += 1) {
      sum += ordered[i].volumeKg
      count += 1
    }
    return {
      key: item.key,
      label: item.label,
      fullDateLabel: item.fullDateLabel,
      dataPointKg: item.volumeKg,
      trendLineKg: Math.round(sum / Math.max(count, 1)),
      workoutsCount: item.workoutsCount,
      workoutTitles: item.titles,
    }
  })
}

export interface MostTrainedExerciseItem {
  exerciseId: string
  name: string
  sessionsCount: number
  setsCount: number
  totalReps: number
  volumeKg: number
  bestWeightKg: number
  best1RM: number
  lastDoneIso: string
}

export function computeMostTrainedExercises(
  logs: LoggedWorkout[],
): MostTrainedExerciseItem[] {
  const map = new Map<string, MostTrainedExerciseItem>()

  for (const w of logs) {
    for (const e of mergeEntriesByExercise(w.entries)) {
      const def = getExerciseById(e.exerciseId)
      if (!def) continue
      const working = e.sets.filter((s) => !s.isWarmup)
      if (working.length === 0) continue

      let vol = 0
      let reps = 0
      let maxW = 0
      let max1RM = 0
      for (const s of working) {
        vol += s.reps * s.weightKg
        reps += s.reps
        if (s.weightKg > maxW) maxW = s.weightKg
        const est = estimateOneRepMax(s.weightKg, s.reps)
        if (est > max1RM) max1RM = est
      }

      const cur = map.get(def.id)
      if (!cur) {
        map.set(def.id, {
          exerciseId: def.id,
          name: def.name,
          sessionsCount: 1,
          setsCount: working.length,
          totalReps: reps,
          volumeKg: Math.round(vol),
          bestWeightKg: maxW,
          best1RM: max1RM,
          lastDoneIso: w.startedAt,
        })
      } else {
        cur.sessionsCount += 1
        cur.setsCount += working.length
        cur.totalReps += reps
        cur.volumeKg += Math.round(vol)
        if (maxW > cur.bestWeightKg) cur.bestWeightKg = maxW
        if (max1RM > cur.best1RM) cur.best1RM = max1RM
        if (workoutTimeMs(w) > new Date(cur.lastDoneIso).getTime()) {
          cur.lastDoneIso = w.startedAt
        }
      }
    }
  }

  return Array.from(map.values()).sort(
    (a, b) =>
      b.sessionsCount - a.sessionsCount ||
      b.setsCount - a.setsCount ||
      b.volumeKg - a.volumeKg,
  )
}

export interface ExerciseRecordRow {
  primaryValue: number
  secondaryValue: number
  dateIso: string
  dateLabel: string
  workoutId: string
  isCurrentPR: boolean
}

export function computeExerciseRecordsTable(
  logs: LoggedWorkout[],
  exerciseId: string,
  mode: 'reps' | 'weight',
  yearFilter: number | 'all' = 'all',
): ExerciseRecordRow[] {
  const bestByKey = new Map<
    number,
    { secondary: number; dateIso: string; workoutId: string }
  >()

  const filtered =
    yearFilter === 'all'
      ? logs
      : logs.filter((w) => new Date(w.startedAt).getFullYear() === yearFilter)

  for (const w of filtered) {
    const entry = findExerciseEntry(w.entries, exerciseId)
    if (!entry) continue
    for (const s of entry.sets) {
      // Échauffements inclus dans les records/PRs (règle A2)
      if (s.reps <= 0 || s.weightKg <= 0) continue
      const key = mode === 'reps' ? s.reps : s.weightKg
      const candidate = mode === 'reps' ? s.weightKg : s.reps
      const existing = bestByKey.get(key)
      if (
        !existing ||
        candidate > existing.secondary ||
        (candidate === existing.secondary &&
          workoutTimeMs(w) > new Date(existing.dateIso).getTime())
      ) {
        bestByKey.set(key, {
          secondary: candidate,
          dateIso: w.startedAt,
          workoutId: w.id,
        })
      }
    }
  }

  const rows = Array.from(bestByKey.entries())
    .sort((a, b) => (mode === 'reps' ? a[0] - b[0] : b[0] - a[0]))
    .map(([primaryValue, data]) => ({
      primaryValue,
      secondaryValue: data.secondary,
      dateIso: data.dateIso,
      dateLabel: formatDate(new Date(data.dateIso), loc(), {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      workoutId: data.workoutId,
      isCurrentPR: false,
    }))

  // Marque la ligne ayant le meilleur 1RM estimé comme PR principal
  let top1RM = 0
  let topIdx = -1
  rows.forEach((r, idx) => {
    const weight = mode === 'reps' ? r.secondaryValue : r.primaryValue
    const reps = mode === 'reps' ? r.primaryValue : r.secondaryValue
    const est = estimateOneRepMax(weight, reps)
    if (est > top1RM) {
      top1RM = est
      topIdx = idx
    }
  })
  if (topIdx >= 0) rows[topIdx].isCurrentPR = true

  return rows
}

export interface ExerciseHistorySession {
  workoutId: string
  workoutTitle: string
  colorId: WorkoutColorToken
  dateIso: string
  dateLabel: string
  sets: SetLog[]
  best1RM: number
  volumeKg: number
}

export function computeExerciseHistory(
  logs: LoggedWorkout[],
  exerciseId: string,
): ExerciseHistorySession[] {
  const sorted = newestFirst(logs)
  const history: ExerciseHistorySession[] = []

  for (const w of sorted) {
    const entry = findExerciseEntry(w.entries, exerciseId)
    if (!entry || entry.sets.length === 0) continue

    let best1RM = 0
    let volumeKg = 0
    for (const s of entry.sets) {
      const est = estimateOneRepMax(s.weightKg, s.reps)
      if (est > best1RM) best1RM = est
      if (!isWarmupSet(s)) {
        volumeKg += s.reps * s.weightKg
      }
    }

    history.push({
      workoutId: w.id,
      workoutTitle: w.title,
      colorId: w.colorId,
      dateIso: w.startedAt,
      dateLabel: formatDate(new Date(w.startedAt), loc(), {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      sets: entry.sets,
      best1RM,
      volumeKg: Math.round(volumeKg),
    })
  }

  return history
}

export interface PrHitItem {
  id: string
  workoutId: string
  workoutTitle: string
  colorId: WorkoutColorToken
  dateIso: string
  dateLabel: string
  year: number
  exerciseId: string
  exerciseName: string
  hitType: 'Poids max' | '1RM estimé'
  weightKg: number
  reps: number
  estimated1RM: number
  valueLabel: string
  gainLabel: string | null
  isBaseline: boolean
}

export function computeAllPrHits(logs: LoggedWorkout[]): PrHitItem[] {
  const chronological = oldestFirst(logs)

  const recordByExercise = new Map<
    string,
    { bestWeight: number; best1RM: number }
  >()
  const hits: PrHitItem[] = []

  for (const w of chronological) {
    const dateObj = new Date(w.startedAt)
    const dateLabel = formatDate(dateObj, loc(), {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })

    for (const entry of mergeEntriesByExercise(w.entries)) {
      const def = getExerciseById(entry.exerciseId)
      if (!def) continue
      const validSets = entry.sets.filter((s) => s.reps > 0)
      if (validSets.length === 0) continue

      let sessMaxWeightSet: SetLog | null = null
      let sessMax1RMSet: SetLog | null = null
      let sessMax1RM = 0

      for (const s of validSets) {
        if (!sessMaxWeightSet || s.weightKg > sessMaxWeightSet.weightKg) {
          sessMaxWeightSet = s
        }
        const est = estimateOneRepMax(s.weightKg, s.reps)
        if (est > sessMax1RM) {
          sessMax1RM = est
          sessMax1RMSet = s
        }
      }

      const prev = recordByExercise.get(def.id)
      if (!prev) {
        recordByExercise.set(def.id, {
          bestWeight: sessMaxWeightSet?.weightKg ?? 0,
          best1RM: sessMax1RM,
        })
        if (sessMaxWeightSet) {
          hits.push({
            id: `hit-${w.id}-${def.id}`,
            workoutId: w.id,
            workoutTitle: w.title,
            colorId: w.colorId,
            dateIso: w.startedAt,
            dateLabel,
            year: dateObj.getFullYear(),
            exerciseId: def.id,
            exerciseName: def.name,
            hitType: 'Poids max',
            weightKg: sessMaxWeightSet.weightKg,
            reps: sessMaxWeightSet.reps,
            estimated1RM: sessMax1RM,
            valueLabel: `${sessMaxWeightSet.weightKg} kg × ${sessMaxWeightSet.reps}`,
            gainLabel: null,
            isBaseline: true,
          })
        }
        continue
      }

      if (sessMaxWeightSet && sessMaxWeightSet.weightKg > prev.bestWeight) {
        const diff = Math.round((sessMaxWeightSet.weightKg - prev.bestWeight) * 10) / 10
        hits.push({
          id: `hit-w-${w.id}-${def.id}`,
          workoutId: w.id,
          workoutTitle: w.title,
          colorId: w.colorId,
          dateIso: w.startedAt,
          dateLabel,
          year: dateObj.getFullYear(),
          exerciseId: def.id,
          exerciseName: def.name,
          hitType: 'Poids max',
          weightKg: sessMaxWeightSet.weightKg,
          reps: sessMaxWeightSet.reps,
          estimated1RM: sessMax1RM,
          valueLabel: `${sessMaxWeightSet.weightKg} kg × ${sessMaxWeightSet.reps}`,
          gainLabel: `+${diff} kg`,
          isBaseline: false,
        })
        prev.bestWeight = sessMaxWeightSet.weightKg
        if (sessMax1RM > prev.best1RM) prev.best1RM = sessMax1RM
      } else if (sessMax1RMSet && sessMax1RM > prev.best1RM) {
        const diff = Math.round((sessMax1RM - prev.best1RM) * 10) / 10
        hits.push({
          id: `hit-1rm-${w.id}-${def.id}`,
          workoutId: w.id,
          workoutTitle: w.title,
          colorId: w.colorId,
          dateIso: w.startedAt,
          dateLabel,
          year: dateObj.getFullYear(),
          exerciseId: def.id,
          exerciseName: def.name,
          hitType: '1RM estimé',
          weightKg: sessMax1RMSet.weightKg,
          reps: sessMax1RMSet.reps,
          estimated1RM: sessMax1RM,
          valueLabel: `${sessMax1RM} kg est. (${sessMax1RMSet.weightKg}×${sessMax1RMSet.reps})`,
          gainLabel: `+${diff} kg 1RM`,
          isBaseline: false,
        })
        prev.best1RM = sessMax1RM
      }
    }
  }

  return hits.sort(
    (a, b) => new Date(b.dateIso).getTime() - new Date(a.dateIso).getTime(),
  )
}

export type MuscleChartMode =
  | 'period-weekly'
  | 'since-start-weekly'
  | 'period-total'

export interface MuscleGroupsSeriesResult {
  mode: MuscleChartMode
  weeksSpan: number
  earliestLabel: string | null
  items: Array<{
    muscle: BodyMuscleId
    fullLabel: string
    label: string
    primary: number
    secondary: number
    effective: number
    tonnageKg: number
  }>
}

export function computeMuscleGroupsChartSeries(
  allLogs: LoggedWorkout[],
  scopedLogs: LoggedWorkout[],
  period: StatsPeriod,
  mode: MuscleChartMode,
  referenceNow: Date = new Date(),
): MuscleGroupsSeriesResult {
  const sourceLogs = mode === 'since-start-weekly' ? allLogs : scopedLogs
  const breakdown = computeMuscleBreakdown(sourceLogs)
  const weeksSpan =
    mode === 'period-total'
      ? 1
      : mode === 'since-start-weekly'
        ? computeWeeksSpan(allLogs, 'all', referenceNow)
        : computeWeeksSpan(scopedLogs, period, referenceNow)

  const divisor = mode === 'period-total' ? 1 : weeksSpan

  return {
    mode,
    weeksSpan: Math.round(weeksSpan * 10) / 10,
    earliestLabel: getEarliestWorkoutLabel(allLogs),
    items: breakdown.map((item) => {
      const primary = Math.round((item.primarySets / divisor) * 10) / 10
      const secondary =
        Math.round(
          ((item.secondarySets * activeSecondaryMuscleWeight) / divisor) * 10,
        ) / 10
      return {
        muscle: item.muscle,
        fullLabel: item.label,
        label:
          item.label.length > 9
            ? `${item.label.slice(0, 8)}…`
            : item.label,
        primary,
        secondary,
        effective: Math.round((primary + secondary) * 10) / 10,
        tonnageKg: item.tonnageKg,
      }
    }),
  }
}

export interface QuickExerciseStats {
  best1RM: number
  bestWeightKg: number
  lastSessionDateLabel: string | null
  lastTopSetLabel: string | null
  lastVolumeKg: number
  lastAvgRir: number | null
}

export function computeQuickExerciseStats(
  logs: LoggedWorkout[],
  exerciseId: string,
): QuickExerciseStats {
  const sorted = newestFirst(logs)

  let best1RM = 0
  let bestWeightKg = 0
  let lastSessionDateLabel: string | null = null
  let lastTopSetLabel: string | null = null
  let lastVolumeKg = 0
  let lastAvgRir: number | null = null

  for (const w of sorted) {
    const entry = findExerciseEntry(w.entries, exerciseId)
    if (!entry || entry.sets.length === 0) continue

    for (const s of entry.sets) {
      if (s.weightKg > bestWeightKg) bestWeightKg = s.weightKg
      const est = estimateOneRepMax(s.weightKg, s.reps)
      if (est > best1RM) best1RM = est
    }

    if (lastSessionDateLabel === null) {
      lastSessionDateLabel = formatDate(new Date(w.startedAt), loc(), {
        day: '2-digit',
        month: 'short',
      })
      let topSet = entry.sets[0]
      let rirSum = 0
      let rirCount = 0
      for (const s of entry.sets) {
        if (s.weightKg > topSet.weightKg) topSet = s
        if (!isWarmupSet(s)) {
          lastVolumeKg += s.weightKg * s.reps
        }
        const derivedRir =
          typeof s.rir === 'number'
            ? s.rir
            : typeof s.rpe === 'number'
              ? Math.max(0, Math.round((10 - s.rpe) * 10) / 10)
              : null
        if (derivedRir !== null) {
          rirSum += derivedRir
          rirCount += 1
        }
      }
      lastTopSetLabel = `${topSet.weightKg} kg × ${topSet.reps}`
      lastAvgRir =
        rirCount > 0 ? Math.round((rirSum / rirCount) * 10) / 10 : null
    }
  }

  return {
    best1RM,
    bestWeightKg,
    lastSessionDateLabel,
    lastTopSetLabel,
    lastVolumeKg: Math.round(lastVolumeKg),
    lastAvgRir,
  }
}
