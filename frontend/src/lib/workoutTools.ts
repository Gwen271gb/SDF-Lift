import { hapticAlarm } from '@/lib/haptics'
import { getCatalogLanguage } from '@/data/exerciseCatalog'
import { newestFirst } from '@/lib/logsOrder'
import { findExerciseEntry } from '@/lib/workoutEntries'
import type {
  LoggedWorkout,
  ProgressiveOverloadRule,
  RestNotificationSound,
  SetLog,
  WarmupRampStepConfig,
} from '@/types/workout'

function lbl(fr: string, en: string): string {
  return getCatalogLanguage() === 'en' ? en : fr
}

export interface BarbellOption {
  id: string
  label: string
  weightKg: number
}

export const BARBELL_OPTIONS: BarbellOption[] = [
  { id: 'olympic', get label() {
      return lbl('Barre olympique (20 kg)', 'Olympic barbell (20 kg)')
    }, weightKg: 20 },
  { id: 'women', get label() {
      return lbl('Barre 15 kg', '15 kg barbell')
    }, weightKg: 15 },
  { id: 'ez', get label() {
      return lbl('Barre EZ (10 kg)', 'EZ bar (10 kg)')
    }, weightKg: 10 },
  { id: 'smith', get label() {
      return lbl('Smith Machine (0 kg)', 'Smith Machine (0 kg)')
    }, weightKg: 0 },
]

export const DEFAULT_PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25]

export interface PlateBreakdown {
  totalTargetKg: number
  barWeightKg: number
  achievableTotalKg: number
  perSidePlates: Array<{ weightKg: number; count: number }>
  remainderKg: number
}

/**
 * Calcule la combinaison optimale de disques par côté pour atteindre une charge cible.
 */
export function computeBarbellPlates(
  targetWeightKg: number,
  barWeightKg = 20,
  availablePlatesKg: number[] = DEFAULT_PLATES_KG,
): PlateBreakdown {
  const sortedPlates = [...availablePlatesKg]
    .filter((p) => p > 0)
    .sort((a, b) => b - a)

  if (targetWeightKg <= barWeightKg || sortedPlates.length === 0) {
    return {
      totalTargetKg: targetWeightKg,
      barWeightKg,
      achievableTotalKg: Math.min(targetWeightKg, barWeightKg),
      perSidePlates: [],
      remainderKg: Math.max(0, targetWeightKg - barWeightKg),
    }
  }

  let perSideRemaining = Math.round(((targetWeightKg - barWeightKg) / 2) * 100) / 100
  const perSidePlates: Array<{ weightKg: number; count: number }> = []

  for (const plate of sortedPlates) {
    if (perSideRemaining + 1e-6 >= plate) {
      const count = Math.floor((perSideRemaining + 1e-6) / plate)
      if (count > 0) {
        perSidePlates.push({ weightKg: plate, count })
        perSideRemaining =
          Math.round((perSideRemaining - count * plate) * 100) / 100
      }
    }
  }

  const loadedPerSide = perSidePlates.reduce(
    (acc, item) => acc + item.weightKg * item.count,
    0,
  )
  const achievableTotalKg =
    Math.round((barWeightKg + loadedPerSide * 2) * 100) / 100

  return {
    totalTargetKg: targetWeightKg,
    barWeightKg,
    achievableTotalKg,
    perSidePlates,
    remainderKg: Math.round((targetWeightKg - achievableTotalKg) * 100) / 100,
  }
}

export interface WarmupStep {
  stepNumber: number
  percent: number
  weightKg: number
  reps: number
}

export const DEFAULT_WARMUP_RAMP_STEPS: WarmupRampStepConfig[] = [
  { percent: 45, reps: 10 },
  { percent: 65, reps: 6 },
  { percent: 80, reps: 3 },
]

export const WARMUP_RAMP_PRESETS: Array<{
  id: string
  label: string
  steps: WarmupRampStepConfig[]
}> = [
  {
    id: 'quick',
    get label() {
      return lbl('Rapide (2)', 'Quick (2)')
    },
    steps: [
      { percent: 50, reps: 8 },
      { percent: 75, reps: 4 },
    ],
  },
  {
    id: 'standard',
    get label() {
      return lbl('Standard (3)', 'Standard (3)')
    },
    steps: DEFAULT_WARMUP_RAMP_STEPS,
  },
  {
    id: 'strength',
    get label() {
      return lbl('Force (4)', 'Strength (4)')
    },
    steps: [
      { percent: 45, reps: 10 },
      { percent: 65, reps: 6 },
      { percent: 80, reps: 3 },
      { percent: 90, reps: 1 },
    ],
  },
]

/**
 * Génère une rampe d'échauffement progressive jusqu'à la charge de travail.
 * Quand `customSteps` est fourni, chaque palier respecte exactement le % configuré.
 */
export function computeWarmupRamp(
  workingWeightKg: number,
  barWeightKg = 20,
  roundStepKg = 2.5,
  customSteps?: WarmupRampStepConfig[],
): WarmupStep[] {
  const step = Math.max(0.5, roundStepKg || 2.5)
  const roundValue = (val: number) =>
    Math.round(Math.round(val / step) * step * 100) / 100

  if (customSteps && customSteps.length > 0) {
    const safeWorking = Math.max(0, workingWeightKg)
    const minFloor =
      barWeightKg > 0 && safeWorking >= barWeightKg ? barWeightKg : 0

    return customSteps.map((tier, idx) => {
      const pct = Math.max(5, Math.min(100, Math.round(tier.percent)))
      const reps = Math.max(1, Math.round(tier.reps))
      const computed =
        safeWorking <= 0
          ? 0
          : Math.max(minFloor, roundValue(safeWorking * (pct / 100)))
      return {
        stepNumber: idx + 1,
        percent: pct,
        weightKg: computed,
        reps,
      }
    })
  }

  if (workingWeightKg <= barWeightKg) {
    return [
      {
        stepNumber: 1,
        percent: 100,
        weightKg: Math.max(0, workingWeightKg),
        reps: 10,
      },
    ]
  }

  const roundToStep = (val: number) => Math.max(barWeightKg, roundValue(val))

  const tiers: Array<{ pct: number; reps: number }> = [
    { pct: 0.45, reps: 10 },
    { pct: 0.65, reps: 6 },
    { pct: 0.8, reps: 3 },
    { pct: 0.9, reps: 1 },
  ]

  return tiers.map((t, idx) => ({
    stepNumber: idx + 1,
    percent: Math.round(t.pct * 100),
    weightKg: idx === 0 ? barWeightKg : roundToStep(workingWeightKg * t.pct),
    reps: t.reps,
  }))
}

export interface OverloadSuggestion {
  exerciseId: string
  lastTopWeightKg: number
  lastTopReps: number
  suggestedWeightKg: number
  suggestedReps: number
  reason: string
}

/**
 * Évalue si la dernière séance validait la règle de surcharge progressive
 * et propose l'incrément configuré.
 */
export function computeOverloadSuggestion(
  logs: LoggedWorkout[],
  exerciseId: string,
  rule: ProgressiveOverloadRule,
): OverloadSuggestion | null {
  if (!rule.enabled) return null

  const sorted = newestFirst(logs)

  let lastSets: SetLog[] | null = null
  for (const w of sorted) {
    const entry = findExerciseEntry(w.entries, exerciseId)
    if (entry && entry.sets.length > 0) {
      lastSets = entry.sets.filter((s) => s.setType !== 'warmup' && !s.isWarmup)
      if (lastSets.length === 0) lastSets = entry.sets
      break
    }
  }

  if (!lastSets || lastSets.length === 0) return null

  const topSet = lastSets.reduce((best, cur) =>
    cur.weightKg > best.weightKg ? cur : best,
  )

  const allMetTarget = lastSets.every((s) => s.reps >= rule.targetReps)
  if (!allMetTarget) return null

  if (rule.mode === 'weight') {
    return {
      exerciseId,
      lastTopWeightKg: topSet.weightKg,
      lastTopReps: topSet.reps,
      suggestedWeightKg:
        Math.round((topSet.weightKg + rule.weightStepKg) * 10) / 10,
      suggestedReps: topSet.reps,
      reason:
          getCatalogLanguage() === 'en'
            ? `Last session ≥ ${rule.targetReps} reps → +${rule.weightStepKg} kg`
            : `Dernière séance ≥ ${rule.targetReps} reps → +${rule.weightStepKg} kg`,
    }
  }

  return {
    exerciseId,
    lastTopWeightKg: topSet.weightKg,
    lastTopReps: topSet.reps,
    suggestedWeightKg: topSet.weightKg,
    suggestedReps: topSet.reps + rule.repStep,
    reason: lbl(`Objectif atteint → +${rule.repStep} rep`, `Goal reached → +${rule.repStep} rep`),
  }
}

export const REST_NOTIFICATION_SOUNDS: Array<{
  id: RestNotificationSound
  label: string
}> = [
  { id: 'double-beep', get label() {
      return lbl('Double bip', 'Double beep')
    } },
  { id: 'chime', get label() {
      return lbl('Cloche douce', 'Soft chime')
    } },
  { id: 'pulse', get label() {
      return lbl('Triple impulsion', 'Triple pulse')
    } },
  { id: 'silent', get label() {
      return lbl('Silencieux', 'Silent')
    } },
]

export function formatRestMMSS(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
}

/**
 * Convertit une chaîne de 0 à 4 chiffres saisis au pavé numérique (MMSS) en secondes.
 * Ex: "300" -> 3 min 00 s (180s), "130" -> 1 min 30 s (90s), "45" -> 45s.
 */
export function parseKeypadDigitsToSeconds(digits: string): number {
  const clean = digits.replace(/\D/g, '').slice(-4).padStart(4, '0')
  const mins = parseInt(clean.slice(0, 2), 10) || 0
  const secs = parseInt(clean.slice(2, 4), 10) || 0
  return Math.min(5999, mins * 60 + secs)
}

export function secondsToKeypadDisplay(totalSec: number): {
  minutes: string
  seconds: string
} {
  const safe = Math.max(0, Math.min(5999, Math.floor(totalSec)))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return {
    minutes: String(mins).padStart(2, '0'),
    seconds: String(secs).padStart(2, '0'),
  }
}

export function computeRestTimerProgress(
  remainingSeconds: number,
  durationSeconds: number,
  countUp: boolean,
  running: boolean,
): number {
  if (durationSeconds <= 0) return 0
  if (countUp) {
    return Math.max(0, Math.min(1, remainingSeconds / durationSeconds))
  }
  if (!running && remainingSeconds >= durationSeconds) return 0
  return Math.max(
    0,
    Math.min(1, (durationSeconds - remainingSeconds) / durationSeconds),
  )
}

let sharedAudio: AudioContext | null = null

export function playRestTimerBeep(
  sound: RestNotificationSound = 'double-beep',
): void {
  if (sound === 'silent') return
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtx) return
    // One context for every beep: they were never closed and browsers limit their number.
    const ctx = (sharedAudio ??= new AudioCtx())
    if (ctx.state === 'suspended') void ctx.resume()
    const now = ctx.currentTime

    const pattern: Array<{
      offset: number
      freq: number
      dur: number
      type: OscillatorType
      peak: number
    }> =
      sound === 'chime'
        ? [
            { offset: 0, freq: 659.25, dur: 0.24, type: 'triangle', peak: 0.2 },
            { offset: 0.16, freq: 987.77, dur: 0.34, type: 'sine', peak: 0.2 },
          ]
        : sound === 'pulse'
          ? [
              { offset: 0, freq: 740, dur: 0.11, type: 'sine', peak: 0.18 },
              { offset: 0.15, freq: 740, dur: 0.11, type: 'sine', peak: 0.18 },
              { offset: 0.3, freq: 988, dur: 0.16, type: 'sine', peak: 0.2 },
            ]
          : [
              { offset: 0, freq: 880, dur: 0.16, type: 'sine', peak: 0.18 },
              { offset: 0.22, freq: 880, dur: 0.16, type: 'sine', peak: 0.18 },
            ]

    pattern.forEach(({ offset, freq, dur, type, peak }) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = type
      osc.frequency.setValueAtTime(freq, now + offset)
      gain.gain.setValueAtTime(0.001, now + offset)
      gain.gain.exponentialRampToValueAtTime(peak, now + offset + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + offset)
      osc.stop(now + offset + dur + 0.02)
    })
  } catch {
    // Ignore si audio bloqué par le navigateur
  }
}

export function vibrateRestTimer(): void {
  // Native vibration in the app (navigator.vibrate is ignored by the WebView).
  hapticAlarm()
}

function roundToIncrement(value: number, step = 2.5): number {
  const s = Math.max(0.5, step || 2.5)
  return Math.round(Math.round(value / s) * s * 100) / 100
}

/**
 * Table RTS de pourcentage du 1RM selon (reps 1..12, RPE 10).
 * Chaque baisse de 1 point de RPE (ou +1 RIR) équivaut environ à +1 répétition en réserve.
 */
const RPE_10_PCT_BY_REPS: Record<number, number> = {
  1: 1.0,
  2: 0.955,
  3: 0.922,
  4: 0.892,
  5: 0.863,
  6: 0.837,
  7: 0.811,
  8: 0.786,
  9: 0.762,
  10: 0.739,
  11: 0.707,
  12: 0.68,
}

export function getRpePercentage(reps: number, rpe: number): number {
  const clampedRpe = Math.max(6, Math.min(10, rpe))
  const effectiveReps = reps + (10 - clampedRpe)
  const floorRep = Math.floor(effectiveReps)
  const ceilRep = Math.ceil(effectiveReps)

  const lookup = (r: number): number => {
    if (r <= 1) return 1.0
    if (r <= 12) return RPE_10_PCT_BY_REPS[r] ?? 0.68
    // Formule continue au-delà de 12 reps effectives (~Epley inverse)
    return Math.max(0.4, 1 / (1 + r / 30))
  }

  if (floorRep === ceilRep) return lookup(floorRep)
  const frac = effectiveReps - floorRep
  return lookup(floorRep) * (1 - frac) + lookup(ceilRep) * frac
}

export interface RpeMatrixRow {
  reps: number
  rpe10Kg: number
  rpe9Kg: number
  rpe8Kg: number
  rpe7Kg: number
}

export function computeRpeEstimation(
  weightKg: number,
  reps: number,
  rpe: number,
  roundStepKg = 2.5,
): {
  estimated1RM: number
  pctUsed: number
  matrix: RpeMatrixRow[]
} {
  const pct = getRpePercentage(Math.max(1, reps), rpe)
  const est1RM =
    weightKg > 0 && pct > 0 ? Math.round((weightKg / pct) * 10) / 10 : 0

  const matrix: RpeMatrixRow[] = [1, 2, 3, 4, 5, 6, 8, 10, 12].map((r) => ({
    reps: r,
    rpe10Kg: roundToIncrement(est1RM * getRpePercentage(r, 10), roundStepKg),
    rpe9Kg: roundToIncrement(est1RM * getRpePercentage(r, 9), roundStepKg),
    rpe8Kg: roundToIncrement(est1RM * getRpePercentage(r, 8), roundStepKg),
    rpe7Kg: roundToIncrement(est1RM * getRpePercentage(r, 7), roundStepKg),
  }))

  return {
    estimated1RM: est1RM,
    pctUsed: Math.round(pct * 1000) / 10,
    matrix,
  }
}

export function computeMaxAttemptWarmup(
  targetMaxKg: number,
  barWeightKg = 20,
  roundStepKg = 2.5,
): WarmupStep[] {
  if (targetMaxKg <= barWeightKg) {
    return [
      {
        stepNumber: 1,
        percent: 100,
        weightKg: Math.max(0, targetMaxKg),
        reps: 5,
      },
    ]
  }

  const tiers = [
    { pct: 0.4, reps: 5 },
    { pct: 0.55, reps: 3 },
    { pct: 0.7, reps: 2 },
    { pct: 0.8, reps: 1 },
    { pct: 0.88, reps: 1 },
    { pct: 0.94, reps: 1 },
  ]

  return tiers.map((t, idx) => ({
    stepNumber: idx + 1,
    percent: Math.round(t.pct * 100),
    weightKg:
      idx === 0
        ? barWeightKg
        : Math.max(barWeightKg, roundToIncrement(targetMaxKg * t.pct, roundStepKg)),
    reps: t.reps,
  }))
}

export function computeMeetAttempts(
  projectedMaxKg: number,
  roundStepKg = 2.5,
): { openerKg: number; secondKg: number; thirdKg: number } {
  return {
    openerKg: roundToIncrement(projectedMaxKg * 0.91, roundStepKg),
    secondKg: roundToIncrement(projectedMaxKg * 0.96, roundStepKg),
    thirdKg: roundToIncrement(projectedMaxKg, roundStepKg),
  }
}

export function computeStrengthScores(
  totalKg: number,
  bodyweightKg: number,
  sex: 'male' | 'female',
): {
  dots: number
  ipfGlPoints: number
  bodyweightRatio: number
} {
  if (totalKg <= 0 || bodyweightKg <= 0) {
    return { dots: 0, ipfGlPoints: 0, bodyweightRatio: 0 }
  }

  const bw = Math.min(200, Math.max(35, bodyweightKg))
  const [a, b, c, d, e] =
    sex === 'male'
      ? [-307.75076, 24.0900756, -0.1918759221, 0.0007391293, -0.000001093]
      : [-57.96288, 13.6175032, -0.1126655495, 0.0005158568, -0.0000010706]

  const dotsDenom = a + b * bw + c * bw ** 2 + d * bw ** 3 + e * bw ** 4
  const dots = dotsDenom > 0 ? Math.round(((500 / dotsDenom) * totalKg) * 10) / 10 : 0

  // Coefficients officiels IPF GL Raw (3 mouvements SBD)
  const [glA, glB, glC] =
    sex === 'male'
      ? [1199.72839, 1025.18162, 0.00921]
      : [610.32796, 1045.59282, 0.03048]
  const glDenom = glA - glB * Math.exp(-glC * bw)
  const ipfGlPoints =
    glDenom > 0 ? Math.round(((100 / glDenom) * totalKg) * 10) / 10 : 0

  return {
    dots,
    ipfGlPoints,
    bodyweightRatio: Math.round((totalKg / bodyweightKg) * 100) / 100,
  }
}

export function computeDailyNutrition(params: {
  weightKg: number
  heightCm: number
  ageYears: number
  sex: 'male' | 'female'
  activityFactor: number
}): {
  bmr: number
  maintenanceKcal: number
  cutKcal: number
  bulkKcal: number
  proteinMinG: number
  proteinOptimalG: number
  proteinHighG: number
} {
  const { weightKg, heightCm, ageYears, sex, activityFactor } = params
  const s = sex === 'male' ? 5 : -161
  const bmr = Math.max(
    900,
    Math.round(10 * weightKg + 6.25 * heightCm - 5 * ageYears + s),
  )
  const maintenanceKcal = Math.round(bmr * activityFactor)
  return {
    bmr,
    maintenanceKcal,
    cutKcal: Math.max(1200, maintenanceKcal - 350),
    bulkKcal: maintenanceKcal + 300,
    proteinMinG: Math.round(weightKg * 1.6),
    proteinOptimalG: Math.round(weightKg * 2.0),
    proteinHighG: Math.round(weightKg * 2.2),
  }
}
