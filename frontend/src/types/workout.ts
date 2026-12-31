import type { AppIconId } from '../lib/appIcon'
import type { BodyMuscleId } from '../features/stats/strengthlogBodyPaths'

export type WorkoutColorToken =
  | 'cyan'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'violet'
  | 'indigo'
  | 'lime'
  | 'slate'

export interface WorkoutColorOption {
  id: WorkoutColorToken
  label: string
  defaultTag: string
  hex: string
}

export type ExerciseCategory =
  | 'barbell'
  | 'dumbbell'
  | 'machine'
  | 'cable'
  | 'bodyweight'

export type MovementPattern = 'push' | 'pull' | 'legs' | 'core'

export interface StrengthStandards {
  beginner: number
  intermediate: number
  advanced: number
  elite: number
}

export interface ExerciseDefinition {
  id: string
  name: string
  nameFr?: string
  nameEn?: string
  category: ExerciseCategory
  pattern: MovementPattern
  primaryMuscles: BodyMuscleId[]
  secondaryMuscles: BodyMuscleId[]
  isCompound?: boolean
  isCustom?: boolean
  archived?: boolean
  /** Multiplicateurs du poids de corps pour le 1RM estimé */
  bodyweightStandards?: StrengthStandards
}

/** Options of a CSV import (see importWorkoutsData). */
export interface ImportWorkoutsOptions {
  /** Delete every workout created by an earlier import (id starting with imp-). */
  replacePreviousImports?: boolean
  /** Custom exercises already in the app whose definition is replaced (same id). */
  repairedCustomExercises?: ExerciseDefinition[]
}

export type SetType = 'working' | 'warmup' | 'dropset'

export interface SetLog {
  id: string
  reps: number
  weightKg: number
  setType?: SetType
  rpe?: number
  rir?: number
  note?: string
  /** The comment comes back on this set in the next workouts. */
  noteKept?: boolean
  isWarmup?: boolean
}

export interface LoggedExerciseEntry {
  exerciseId: string
  /** Exercices consécutifs partageant le même id = superset. */
  supersetId?: string
  note?: string
  sets: SetLog[]
}

export interface ProgressiveOverloadRule {
  enabled: boolean
  mode: 'weight' | 'reps'
  weightStepKg: number
  repStep: number
  targetReps: number
}

export interface WorkoutTemplate {
  id: string
  name: string
  colorId: WorkoutColorToken
  favorite: boolean
  exerciseIds: string[]
  targetSetsPerExercise: Record<string, number>
  overloadByExercise?: Record<string, ProgressiveOverloadRule>
  /** exerciseId -> supersetId (exercices consécutifs liés). */
  supersetByExercise?: Record<string, string>
  notes?: string
  lastDoneAt?: string
}

export interface ProgramFolder {
  id: string
  name: string
  frequency: string
  colorId: WorkoutColorToken
  templateIds: string[]
  weeksCount: number
  currentWeek: number
}

export interface LoggedWorkout {
  id: string
  templateId?: string
  title: string
  colorId: WorkoutColorToken
  startedAt: string // ISO timestamp
  durationMinutes: number
  kcal?: number
  entries: LoggedExerciseEntry[]
  notes?: string
  /** Sliders of the finish page, continuous 0 (poor / deficit) to 100 (good / surplus); only the ones moved. */
  checkIn?: { feeling?: number; sleep?: number; calories?: number }
}

export type StatsPeriod = '7d' | '28d' | '90d' | '1y' | 'all'

export type PinnedGraphKind =
  | 'overview-lifted'
  | 'overview-workouts'
  | 'overview-reps'
  | 'overview-sets'
  | 'overview-heaviest'
  | 'overview-time'
  | 'volume-trend'
  | 'most-trained-muscles'
  | 'most-trained-exercises'
  | 'muscle-heatmap'
  | 'weekly-volume-colors'
  | 'color-distribution'
  | 'consistency-calendar'
  | 'rep-zones'
  | 'exercise-1rm'
  | 'exercise-volume'
  | 'exercise-rep-max'

export interface PinnedGraphConfig {
  id: string
  kind: PinnedGraphKind
  exerciseId?: string
  title: string
  subtitle: string
}

export type OneRMFormula = 'epley' | 'brzycki'

export type HomeWidgetId =
  | 'week-strip'
  | 'monthly-dots'
  | 'overview'
  | 'muscle-heatmap'

export interface HomeWidgetConfig {
  id: HomeWidgetId
  label: string
  visible: boolean
}

export type AppLanguage = 'fr' | 'en'

export type RestNotificationSound = 'double-beep' | 'chime' | 'pulse' | 'silent'

export interface WarmupRampStepConfig {
  percent: number
  reps: number
}

export interface AppSettings {
  language: AppLanguage
  restTimerEnabled: boolean
  defaultRestSeconds: number
  autoStartRestOnCheck: boolean
  restTimerCountUp: boolean
  restTimerShowProgress: boolean
  restNotificationSound: RestNotificationSound
  restSecondsByExercise: Record<string, number>
  restSoundEnabled: boolean
  restVibrationEnabled: boolean
  /** Android app: remaining rest time in the notification shade (default on). */
  restTimerNotificationEnabled?: boolean
  /** Friends' new records as notifications (Android) or toasts (web). Default on. */
  friendPrNotificationsEnabled?: boolean
  /** Weight / reps typed on the app's own keypad instead of the phone keyboard (default on). */
  inAppKeypad?: boolean
  /** Records shown during a workout: PR dot on the set (default), record-to-beat line, or nothing. */
  livePrDisplay?: 'badge' | 'target' | 'off'
  showRirInExerciseHeader: boolean
  oneRmFormula: OneRMFormula
  defaultOverload: ProgressiveOverloadRule
  availablePlatesKg: number[]
  defaultBarWeightKg: number
  colorTags: Partial<Record<WorkoutColorToken, string>>
  homeWidgets: HomeWidgetConfig[]
  weekStartsOn: 'monday' | 'sunday'
  /** Objectif de séances par semaine (anneau du calendrier mensuel). */
  weeklyWorkoutGoal: number
  /** Prénom / pseudo affiché sur l'accueil et le profil (vide = générique). */
  displayName: string
  weightRoundStepKg: number
  warmupRampSteps: WarmupRampStepConfig[]
  showPlateCalculatorOnSets: boolean
  showCaloriesCalculation: boolean
  showExerciseSummaryInWorkout: boolean
  keepScreenAwake: boolean
  showEstimatedFinishTime: boolean
  largeActiveWorkoutBar: boolean
  secondaryMuscleWeight: 0 | 0.5 | 1
  /** Short vibrations on taps (default on). */
  hapticsEnabled?: boolean
  /** Haptic strength in % (10–100, default 70). */
  hapticStrength?: number
  /** Duration of a simple haptic tap in ms (5–60, default 30). */
  hapticDurationMs?: number
  /** Legacy v0.2.1 preset, only read to seed hapticStrength. */
  hapticIntensity?: 'light' | 'medium' | 'strong'
  /** Per-category switches (missing = on). Keys: see HapticCategory in lib/haptics. */
  hapticCategories?: Partial<
    Record<'buttons' | 'navigation' | 'toggles' | 'setCheck' | 'workoutFinish' | 'destructive', boolean>
  >
  /** Seed color (#RRGGBB) the Material 3 palette is generated from. */
  themeSeedColor: string
  /** How colorful the generated palette is. */
  themePaletteStyle: 'tonal' | 'vibrant' | 'expressive'
  /** Charts and muscle map colors: follow the theme (default) or a custom seed. */
  dataColorMode?: 'theme' | 'custom'
  /** Seed (#RRGGBB) of the chart palette when dataColorMode is 'custom'. */
  dataColorSeed?: string
  /** Charts and muscle map contrast. Missing = 'soft' (default). */
  dataColorContrast?: 'soft' | 'expressive'
  /** App icon chosen in Settings (see lib/appIcon). Missing = original logo. */
  appIcon?: AppIconId
}

export interface ActiveSetDraft extends SetLog {
  completed: boolean
}

export interface ActiveExerciseDraft {
  /**
   * Identifies the entry: the same exercise can be in a workout several times.
   * Missing on workouts started by older versions (use entryKey()).
   */
  key?: string
  exerciseId: string
  supersetId?: string
  note?: string
  restSecondsOverride?: number
  overloadOverride?: ProgressiveOverloadRule
  sets: ActiveSetDraft[]
}

export interface ActiveWorkoutSession {
  id: string
  templateId?: string
  title: string
  colorId: WorkoutColorToken
  startedAtIso: string
  elapsedSeconds: number
  /** Horodatage du dernier incrément du chrono : rattrape le temps écran verrouillé / app fermée. */
  lastTickAtMs?: number
  paused: boolean
  entries: ActiveExerciseDraft[]
  /** Présent quand on modifie une séance déjà enregistrée (remplace le log au lieu d'en créer un). */
  editingLogId?: string
  /** Durée d'origine (min) de la séance modifiée, éditable. */
  editDurationMinutes?: number
}

export interface RestTimerState {
  running: boolean
  durationSeconds: number
  /** Duration the rest was started with, once +/- time has been used. */
  baseSeconds?: number
  remainingSeconds: number
  lastUpdatedAtMs: number
}

export interface BodyweightEntry {
  /** YYYY-MM-DD (local) */
  date: string
  kg: number
}
