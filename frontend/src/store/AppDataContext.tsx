import { useFriendPrNotifications } from '@/lib/friendPrs'
import { useRestTimerNotification } from '@/lib/restTimerNotification'
import { describeNextSet, workoutClockStartMs } from '@/lib/nextSet'
import { formatFrenchNumber } from '@/lib/utils'
import { syncHapticSettings } from '@/lib/haptics'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { flushSync } from 'react-dom'
import { sessionElapsedSeconds, settleRest, useRestEnd } from '@/lib/liveClock'
import { newestFirst } from '@/lib/logsOrder'
import { restoreDataMode } from '@/lib/dataMode'
import { createStateWriter } from '@/lib/persistState'
import { carriedNote } from '@/lib/setNotes'
import { isTabOutdated, watchOtherTabs } from '@/lib/otherTab'
import {
  canRestoreFromServer,
  clearRescue,
  readStoredState,
  takeRescueNotice,
} from '@/lib/localRescue'
import {
  isLastInGroup,
  linkWithNext,
  normalizeSupersets,
  supersetMapFromItems,
  unlinkAt,
} from '@/lib/superset'
import { entryKey, newEntryKey, newSetId } from '@/lib/workoutEntries'
import { toast } from 'sonner'
import {
  apiLogin,
  apiRegister,
  clearAuth,
  clearServerKey,
  loadAuth,
  saveAuth,
  type AuthState,
} from '@/lib/api'
import {
  applyPull,
  clearSyncMeta,
  loadSyncMeta,
  type ApplyResult,
  type SyncDocWire,
  type SyncMeta,
  type SyncSnapshot,
} from '@/lib/sync'
import { useDisplayNameSync } from '@/lib/useDisplayNameSync'
import { clearAvatars, resetMyAvatar, useAvatarSync } from '@/lib/avatar'
import { DEFAULT_THEME } from '@/theme/options'
import { useSyncEngine,type SyncStatus } from '@/lib/useSyncEngine'
import {
  getCatalogLanguage,
  getAllExercises,
  getExerciseById,
  syncCatalogLanguage,
  syncCustomExercisesRegistry,
} from '@/data/exerciseCatalog'
import {
  buildDemoDataset,
  INITIAL_PINNED_GRAPHS,
  INITIAL_WORKOUT_TEMPLATES,
  type ProgramSummary,
} from '@/data/seedWorkouts'
import { toLocalIso } from '@/lib/clock'
import {
  latestBodyweightKg,
  removeBodyweightEntry,
  sanitizeBodyweightLog,
  upsertBodyweightEntry,
} from '@/lib/bodyweight'
import { toDateKey } from '@/lib/weekCalendar'
import { syncWorkoutColorTags } from '@/data/workoutColors'
import {
  syncOneRmFormula,
  syncSecondaryMuscleWeight,
  syncWeekStartsOn,
} from '@/lib/statsEngine'
import {
  computeOverloadSuggestion,
  computeWarmupRamp,
  DEFAULT_PLATES_KG,
  DEFAULT_WARMUP_RAMP_STEPS,
  playRestTimerBeep,
  vibrateRestTimer,
} from '@/lib/workoutTools'
import type {
  ActiveExerciseDraft,
  ActiveSetDraft,
  ActiveWorkoutSession,
  AppSettings,
  BodyweightEntry,
  ExerciseDefinition,
  ImportWorkoutsOptions,
  HomeWidgetConfig,
  LoggedExerciseEntry,
  LoggedWorkout,
  PinnedGraphConfig,
  ProgramFolder,
  ProgressiveOverloadRule,
  RestTimerState,
  SetType,
  WorkoutColorToken,
  WorkoutTemplate,
} from '@/types/workout'

const STORAGE_KEY_V2 = 'sdf_lift_app_state_v2'
const STORAGE_KEY_V1 = 'sdf_lift_app_state_v1'

/** What the finish page sends when saving the active workout. */
export interface FinishSessionOptions {
  /** Start chosen on the finish page (local ISO, no time zone). */
  startedAtIso?: string
  /** Minutes between the start and end chosen on the finish page. */
  durationMinutes?: number
  saveAsTemplate?: boolean
  /** Also save the sets left unchecked (if they have reps). */
  includeUncheckedSets?: boolean
  /** Workout comment (empty = none). */
  notes?: string
  checkIn?: LoggedWorkout['checkIn']
}
export const DEFAULT_HOME_WIDGETS: HomeWidgetConfig[] = [
  { id: 'week-strip', label: 'Calendrier de la semaine', visible: true },
  { id: 'monthly-dots', label: 'Calendrier mensuel à points', visible: true },
  { id: 'overview', label: 'Aperçu des performances', visible: true },
  { id: 'muscle-heatmap', label: 'Muscles travaillés', visible: false },
]

export const DEFAULT_APP_SETTINGS: AppSettings = {
  language: 'fr',
  restTimerEnabled: true,
  defaultRestSeconds: 180,
  autoStartRestOnCheck: true,
  restTimerCountUp: false,
  restTimerShowProgress: true,
  restNotificationSound: 'double-beep',
  restSecondsByExercise: {},
  restSoundEnabled: true,
  restVibrationEnabled: true,
  showRirInExerciseHeader: false,
  oneRmFormula: 'epley',
  defaultOverload: {
    enabled: true,
    mode: 'weight',
    weightStepKg: 2.5,
    repStep: 1,
    targetReps: 10,
  },
  availablePlatesKg: DEFAULT_PLATES_KG,
  defaultBarWeightKg: 20,
  colorTags: {},
  homeWidgets: DEFAULT_HOME_WIDGETS,
  weekStartsOn: 'monday',
  weeklyWorkoutGoal: 4,
  displayName: '',
  weightRoundStepKg: 2.5,
  warmupRampSteps: DEFAULT_WARMUP_RAMP_STEPS,
  showPlateCalculatorOnSets: true,
  showCaloriesCalculation: true,
  showExerciseSummaryInWorkout: false,
  keepScreenAwake: false,
  showEstimatedFinishTime: true,
  largeActiveWorkoutBar: false,
  secondaryMuscleWeight: 0.5,
  themeSeedColor: DEFAULT_THEME.seed,
  themePaletteStyle: DEFAULT_THEME.style,
}

export const INITIAL_PROGRAM_FOLDERS: ProgramFolder[] = []

interface PersistedState {
  templates: WorkoutTemplate[]
  logs: LoggedWorkout[]
  pinnedGraphs: PinnedGraphConfig[]
  bodyweightKg: number
  bodyweightLog: BodyweightEntry[]
  customExercises: ExerciseDefinition[]
  programFolders: ProgramFolder[]
  manual1RMs: Record<string, number>
  exerciseNotes: Record<string, string>
  settings: AppSettings
  activeSession: ActiveWorkoutSession | null
  /**
   * 'demo' = données d'exemple, 'real' = compte de l'utilisateur,
   * null = premier lancement (écran d'accueil / onboarding).
   */
  dataMode: DataMode | null
}

export type DataMode = 'demo' | 'real'

function createEmptyState(
  settings: AppSettings = DEFAULT_APP_SETTINGS,
  bodyweightKg = 75,
): PersistedState {
  return {
    templates: [],
    logs: [],
    pinnedGraphs: INITIAL_PINNED_GRAPHS.filter((g) => !g.exerciseId),
    bodyweightKg,
    bodyweightLog: [],
    customExercises: [],
    programFolders: INITIAL_PROGRAM_FOLDERS,
    manual1RMs: {},
    exerciseNotes: {},
    settings,
    activeSession: null,
    dataMode: null,
  }
}

function createDemoState(settings: AppSettings = DEFAULT_APP_SETTINGS): PersistedState {
  const demo = buildDemoDataset(new Date())
  return {
    ...createEmptyState(settings, 78),
    templates: demo.templates,
    logs: demo.logs,
    pinnedGraphs: INITIAL_PINNED_GRAPHS,
    bodyweightLog: demo.bodyweightLog,
    bodyweightKg: latestBodyweightKg(demo.bodyweightLog, 78),
    dataMode: 'demo',
  }
}

function loadInitialState(): PersistedState {
  try {
    if (localStorage.getItem(STORAGE_KEY_V2)) {
      const parsed = readStoredState(STORAGE_KEY_V2) as Partial<PersistedState> | null
      if (parsed) {
        const logs = parsed.logs ?? []
        return {
          templates: parsed.templates ?? [],
          logs,
          pinnedGraphs: parsed.pinnedGraphs ?? INITIAL_PINNED_GRAPHS,
          bodyweightKg:
            typeof parsed.bodyweightKg === 'number' ? parsed.bodyweightKg : 78,
          bodyweightLog: sanitizeBodyweightLog(parsed.bodyweightLog),
          customExercises: Array.isArray(parsed.customExercises)
            ? parsed.customExercises
            : [],
          programFolders: Array.isArray(parsed.programFolders)
            ? parsed.programFolders
            : INITIAL_PROGRAM_FOLDERS,
          manual1RMs: parsed.manual1RMs ?? {},
          exerciseNotes: parsed.exerciseNotes ?? {},
          settings: {
            ...DEFAULT_APP_SETTINGS,
            ...parsed.settings,
            defaultOverload: {
              ...DEFAULT_APP_SETTINGS.defaultOverload,
              ...parsed.settings?.defaultOverload,
            },
            homeWidgets:
              Array.isArray(parsed.settings?.homeWidgets) &&
              parsed.settings.homeWidgets.length > 0
                ? parsed.settings.homeWidgets
                : DEFAULT_HOME_WIDGETS,
            warmupRampSteps:
              Array.isArray(parsed.settings?.warmupRampSteps) &&
              parsed.settings.warmupRampSteps.length > 0
                ? parsed.settings.warmupRampSteps
                : DEFAULT_WARMUP_RAMP_STEPS,
            restSecondsByExercise:
              parsed.settings?.restSecondsByExercise &&
              typeof parsed.settings.restSecondsByExercise === 'object'
                ? parsed.settings.restSecondsByExercise
                : {},
          },
          // Sessions saved by old versions have no clock anchor: count from now.
          activeSession: parsed.activeSession
            ? { ...parsed.activeSession, lastTickAtMs: parsed.activeSession.lastTickAtMs ?? Date.now() }
            : null,
          dataMode: restoreDataMode(parsed.dataMode, logs),
        }
      }
      // Unreadable: with an account, skip the welcome screen, the sync brings everything back.
      return { ...createEmptyState(), dataMode: canRestoreFromServer() ? 'real' : null }
    }

    const rawV1 = localStorage.getItem(STORAGE_KEY_V1)
    if (rawV1) {
      const parsed = JSON.parse(rawV1) as Partial<PersistedState>
      if (Array.isArray(parsed.templates) && Array.isArray(parsed.logs)) {
        return {
          templates: parsed.templates,
          logs: parsed.logs,
          pinnedGraphs: parsed.pinnedGraphs ?? INITIAL_PINNED_GRAPHS,
          bodyweightKg:
            typeof parsed.bodyweightKg === 'number' ? parsed.bodyweightKg : 78,
          bodyweightLog: [],
          customExercises: [],
          programFolders: INITIAL_PROGRAM_FOLDERS,
          manual1RMs: {},
          exerciseNotes: {},
          settings: DEFAULT_APP_SETTINGS,
          activeSession: null,
          dataMode: 'demo',
        }
      }
    }
  } catch {
    // Stockage illisible : on repart sur l'onboarding
  }

  // Premier lancement : compte vierge en attente du choix (vierge / démo / import)
  return createEmptyState()
}

export interface CreateTemplateInput {
  name: string
  colorId: WorkoutColorToken
  favorite: boolean
  exerciseIds: string[]
  targetSetsPerExercise?: Record<string, number>
  overloadByExercise?: Record<string, ProgressiveOverloadRule>
  supersetByExercise?: Record<string, string>
  notes?: string
}

export interface StartSessionSeed {
  template?: WorkoutTemplate
  fromLog?: LoggedWorkout
  title?: string
  colorId?: WorkoutColorToken
}

interface AppDataContextValue {
  templates: WorkoutTemplate[]
  logs: LoggedWorkout[]
  pinnedGraphs: PinnedGraphConfig[]
  bodyweightKg: number
  bodyweightLog: BodyweightEntry[]
  customExercises: ExerciseDefinition[]
  programFolders: ProgramFolder[]
  manual1RMs: Record<string, number>
  exerciseNotes: Record<string, string>
  settings: AppSettings
  activeSession: ActiveWorkoutSession | null
  activeSessionOpen: boolean
  restTimer: RestTimerState
  referenceNow: Date

  // Settings & Profile
  setBodyweightKg: (kg: number) => void
  /** One entry per day (same-day replace); updates the current weight. */
  addBodyweightEntry: (kg: number, date?: string) => void
  deleteBodyweightEntry: (date: string) => void
  updateSettings: (patch: Partial<AppSettings>) => void
  setManual1RM: (exerciseId: string, valueKg: number | null) => void
  setExerciseNote: (exerciseId: string, note: string) => void

  // Custom Exercises CRUD
  createCustomExercise: (
    ex: Omit<ExerciseDefinition, 'id' | 'isCustom'>,
  ) => ExerciseDefinition
  updateCustomExercise: (
    id: string,
    patch: Partial<Omit<ExerciseDefinition, 'id'>>,
  ) => void
  deleteCustomExercise: (id: string) => void

  // Programs & Templates
  toggleFavoriteTemplate: (id: string) => void
  createTemplate: (input: CreateTemplateInput) => WorkoutTemplate
  updateTemplate: (id: string, patch: Partial<CreateTemplateInput>) => void
  duplicateTemplate: (id: string) => WorkoutTemplate | null
  deleteTemplate: (id: string) => void
  reorderTemplates: (orderedIds: string[]) => void
  createProgramFolder: (
    folder: Omit<ProgramFolder, 'id'>,
  ) => ProgramFolder
  updateProgramFolder: (id: string, patch: Partial<ProgramFolder>) => void
  deleteProgramFolder: (id: string) => void

  // Logs & Import
  logWorkout: (workout: Omit<LoggedWorkout, 'id'>) => LoggedWorkout
  importWorkoutsData: (
    workouts: LoggedWorkout[],
    newCustomExercises?: ExerciseDefinition[],
    options?: ImportWorkoutsOptions,
  ) => void
  updateLoggedWorkoutColor: (logId: string, colorId: WorkoutColorToken) => void
  deleteLoggedWorkout: (logId: string) => void

  // Pinned graphs
  isGraphPinned: (kind: PinnedGraphConfig['kind'], exerciseId?: string) => boolean
  togglePinGraph: (config: Omit<PinnedGraphConfig, 'id'>) => void
  movePinnedGraph: (id: string, direction: 'up' | 'down') => void
  reorderPinnedGraphs: (orderedIds: string[]) => void

  // Active workout & Rest timer
  setActiveSessionOpen: (open: boolean) => void
  startActiveSession: (seed: StartSessionSeed) => void
  updateActiveSessionMeta: (
    patch: Partial<
      Pick<
        ActiveWorkoutSession,
        'title' | 'colorId' | 'paused' | 'startedAtIso' | 'editDurationMinutes'
      >
    >,
  ) => void
  cancelActiveSession: () => void
  finishActiveSession: (options?: FinishSessionOptions) => LoggedWorkout | null
  saveActiveSessionAsTemplate: () => WorkoutTemplate | null
  // Running workout: entries are identified by their key (entryKey in
  // lib/workoutEntries), as the same exercise can be there several times.
  addExerciseToActiveSession: (exerciseId: string) => void
  replaceActiveExercise: (key: string, newExerciseId: string) => void
  removeActiveExercise: (key: string) => void
  reorderActiveExercises: (orderedKeys: string[]) => void
  linkActiveExerciseWithNext: (key: string) => void
  unlinkActiveExercise: (key: string) => void
  updateActiveExerciseNote: (key: string, note: string) => void
  updateActiveExerciseOverload: (
    key: string,
    rule: ProgressiveOverloadRule,
  ) => void
  updateActiveExerciseRest: (key: string, seconds?: number) => void
  addSetToActiveExercise: (key: string, setType?: SetType) => void
  addWarmupRampToActiveExercise: (key: string) => void
  updateActiveSet: (
    key: string,
    setId: string,
    patch: Partial<ActiveSetDraft>,
  ) => void
  toggleActiveSetCompleted: (key: string, setId: string) => void
  removeActiveSet: (key: string, setId: string) => void
  startRestTimer: (seconds?: number) => void
  toggleRestTimer: () => void
  adjustRestTimer: (deltaSeconds: number) => void
  resetRestTimer: (seconds?: number) => void

  // Données & onboarding
  /** null = premier lancement (afficher l'onboarding). */
  dataMode: DataMode | null
  loadDemoData: () => void
  eraseAllData: () => void
  completeOnboarding: (input: OnboardingInput) => void
  followQuickProgram: (
    program: ProgramSummary,
    frequencyLabel: string,
  ) => ProgramFolder | null
  restoreLoggedWorkout: (workout: LoggedWorkout) => void
  /** false si une séance est déjà en cours. */
  startEditingLoggedWorkout: (logId: string) => boolean

  // Compte & synchro
  /** Username when logged in, null otherwise. */
  authUsername: string | null
  syncStatus: SyncStatus
  lastSyncedAt: number | null
  /** Rejects with ApiError / TypeError (network) on failure. */
  login: (username: string, password: string) => Promise<void>
  register: (username: string, password: string) => Promise<void>
  /** Local data is kept. */
  logout: () => void
  syncNow: () => void
  /** Synchronise puis efface les données locales ; false si hors-ligne / échec. */
  signOut: () => Promise<boolean>
}

export interface OnboardingInput {
  mode: 'fresh' | 'demo' | 'import'
  displayName: string
  bodyweightKg: number
  weeklyWorkoutGoal: number
  importedLogs?: LoggedWorkout[]
  importedCustomExercises?: ExerciseDefinition[]
}

const AppDataContext = createContext<AppDataContextValue | null>(null)

function snapshotOf(s: PersistedState): SyncSnapshot {
  return {
    logs: s.logs,
    templates: s.templates,
    programFolders: s.programFolders,
    customExercises: s.customExercises,
    settings: s.settings,
    bodyweightKg: s.bodyweightKg,
    bodyweightLog: s.bodyweightLog,
    pinnedGraphs: s.pinnedGraphs,
    manual1RMs: s.manual1RMs,
    exerciseNotes: s.exerciseNotes,
  }
}

/** Sets a workout starts with for an exercise (last time + progressive overload). */
export function buildDraftSetsFromHistory(
  logs: LoggedWorkout[],
  exerciseId: string,
  fallbackCount: number,
  overloadRule: ProgressiveOverloadRule,
  /** 0 = first appearance of the exercise in the workout, 1 = second… */
  occurrence = 0,
): ActiveSetDraft[] {
  const sorted = newestFirst(logs)
  const suggestion = computeOverloadSuggestion(logs, exerciseId, overloadRule)

  for (const w of sorted) {
    // Same appearance last time (2nd lateral raises <- 2nd lateral raises), else the last one.
    const all = w.entries.filter((e) => e.exerciseId === exerciseId && e.sets.length > 0)
    const found = all[Math.min(occurrence, all.length - 1)]
    if (found && found.sets.length > 0) {
      return found.sets.map((s, idx) => ({
        id: newSetId('act', exerciseId, idx),
        reps: suggestion ? suggestion.suggestedReps : s.reps,
        weightKg:
          suggestion && s.setType !== 'warmup' && !s.isWarmup
            ? suggestion.suggestedWeightKg
            : s.weightKg,
        setType: s.setType ?? (s.isWarmup ? 'warmup' : 'working'),
        isWarmup: s.setType === 'warmup' || s.isWarmup,
        rir: s.rir,
        ...carriedNote(s),
        completed: false,
      }))
    }
  }

  return Array.from({ length: fallbackCount }, (_, idx) => ({
    id: newSetId('act', exerciseId, idx),
    reps: 10,
    weightKg: 40,
    setType: 'working' as SetType,
    completed: false,
  }))
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => {
    const initial = loadInitialState()
    syncCustomExercisesRegistry(initial.customExercises)
    syncWorkoutColorTags(initial.settings.colorTags)
    syncOneRmFormula(initial.settings.oneRmFormula)
    syncWeekStartsOn(initial.settings.weekStartsOn)
    syncSecondaryMuscleWeight(initial.settings.secondaryMuscleWeight)
    return initial
  })

  const [writeState] = useState(() => createStateWriter<PersistedState>(STORAGE_KEY_V2))
  const [activeSessionOpen, setActiveSessionOpen] = useState(false)
  const [restTimer, setRestTimer] = useState<RestTimerState>(() => ({
    running: false,
    durationSeconds: state.settings.defaultRestSeconds,
    remainingSeconds: state.settings.defaultRestSeconds,
    lastUpdatedAtMs: Date.now(),
  }))

  const settingsRef = useRef(state.settings)
  settingsRef.current = state.settings
  const restTimerRef = useRef(restTimer)
  restTimerRef.current = restTimer
  // The rest timer was running when the workout was paused: resume it with the workout.
  const restPausedWithSessionRef = useRef(false)

  // Synchroniser les registres globaux (statsEngine, workoutColors, catalogue)
  // PENDANT le rendu du provider : les enfants sont rendus après, donc
  // getAllExercises / getExerciseById / stats voient immédiatement le nouvel état
  // (ex. un exercice perso apparaît dans la liste dès sa création).
  // Ces fonctions sont de simples affectations idempotentes, sans effet de bord DOM.
  syncCustomExercisesRegistry(state.customExercises)
  syncWorkoutColorTags(state.settings.colorTags)
  syncOneRmFormula(state.settings.oneRmFormula)
  syncWeekStartsOn(state.settings.weekStartsOn)
  syncSecondaryMuscleWeight(state.settings.secondaryMuscleWeight)
  syncHapticSettings(state.settings)
  syncCatalogLanguage(state.settings.language ?? 'fr')

  useEffect(() => {
    document.documentElement.lang = state.settings.language ?? 'fr'
  }, [state.settings.language])

  useEffect(() => watchOtherTabs(STORAGE_KEY_V2), [])

  useEffect(() => {
    const notice = takeRescueNotice()
    if (!notice) return
    const copied = notice === 'copied'
    toast.warning(
      settingsRef.current.language === 'en'
        ? `Some saved data was damaged.${copied ? ' A copy of it was kept on this device.' : ''}`
        : `Des données enregistrées étaient abîmées.${copied ? ' Une copie est gardée sur ce téléphone.' : ''}`,
      { duration: 10000 },
    )
  }, [])

  useEffect(() => {
    if (isTabOutdated() || writeState(state)) return
    // The current workouts matter more than a copy of old damaged data.
    if (clearRescue() && writeState(state)) return
    // Storage full or blocked: say it, or the workout would be lost without a word.
    toast.error(
      state.settings.language === 'en'
        ? 'Storage is full: your latest changes are not saved on this device'
        : 'Stockage plein : tes derniers changements ne sont pas enregistrés sur cet appareil',
      { id: 'storage-full', duration: 10_000 },
    )
  }, [state, writeState])

  // Workout clock and rest timer: the state holds an anchor, the screens that show a
  // time compute it live (lib/liveClock). Nothing here runs every second.
  const onRestEnd = () => {
    const { restSoundEnabled, restNotificationSound, restVibrationEnabled } = settingsRef.current
    if (restSoundEnabled && restNotificationSound !== 'silent') playRestTimerBeep(restNotificationSound)
    if (restVibrationEnabled) vibrateRestTimer()
    setRestTimer((prev) => {
      // The rest is over: drop any +/- extension so a re-launch starts from
      // the duration it was first launched with (also shown in the notification).
      const base = prev.baseSeconds ?? prev.durationSeconds
      return {
        ...prev,
        running: false,
        durationSeconds: base,
        baseSeconds: undefined,
        remainingSeconds: base,
        lastUpdatedAtMs: Date.now(),
      }
    })
  }
  useRestEnd(restTimer, Boolean(state.settings.restTimerCountUp), onRestEnd)

  // Horloge réelle de l'app ("aujourd'hui"). Rafraîchie au changement de jour,
  // toutes les 5 min et au retour au premier plan — pas chaque seconde, pour ne
  // pas recalculer toutes les stats en permanence.
  const [clockNow, setClockNow] = useState(() => new Date())
  useEffect(() => {
    const refresh = (force: boolean) =>
      setClockNow((prev) => {
        const next = new Date()
        const dayChanged = toDateKey(next) !== toDateKey(prev)
        const stale = next.getTime() - prev.getTime() >= 5 * 60_000
        return force || dayChanged || stale ? next : prev
      })
    const interval = window.setInterval(() => refresh(false), 30_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh(true)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  // Jamais avant la dernière séance enregistrée (ex. séance saisie "dans le futur")
  const referenceNow = useMemo(() => {
    const latestLog = state.logs.reduce((max, item) => {
      const ts = new Date(item.startedAt).getTime()
      return ts > max ? ts : max
    }, 0)
    return latestLog > clockNow.getTime() ? new Date(latestLog) : clockNow
  }, [state.logs, clockNow])

  const startRestTimer = useCallback((seconds?: number) => {
    restPausedWithSessionRef.current = false
    const dur = Math.max(5, seconds ?? settingsRef.current.defaultRestSeconds)
    const countUp = settingsRef.current.restTimerCountUp
    setRestTimer({
      running: true,
      durationSeconds: dur,
      remainingSeconds: countUp ? 0 : dur,
      lastUpdatedAtMs: Date.now(),
    })
  }, [])

  const toggleRestTimer = useCallback(() => {
    restPausedWithSessionRef.current = false
    const countUp = settingsRef.current.restTimerCountUp
    const now = Date.now()
    setRestTimer((prev) => ({
      ...settleRest(prev, countUp, now),
      running: !prev.running,
      lastUpdatedAtMs: now,
    }))
  }, [])

  const adjustRestTimer = useCallback((deltaSeconds: number) => {
    const countUp = settingsRef.current.restTimerCountUp
    const now = Date.now()
    setRestTimer((prev) => {
      const next = Math.max(5, settleRest(prev, countUp, now).remainingSeconds + deltaSeconds)
      return {
        ...prev,
        durationSeconds: Math.max(next, prev.durationSeconds),
        baseSeconds: prev.baseSeconds ?? prev.durationSeconds,
        remainingSeconds: next,
        lastUpdatedAtMs: now,
      }
    })
  }, [])

  const resetRestTimer = useCallback((seconds?: number) => {
    restPausedWithSessionRef.current = false
    const dur = Math.max(5, seconds ?? settingsRef.current.defaultRestSeconds)
    const countUp = settingsRef.current.restTimerCountUp
    setRestTimer({
      running: false,
      durationSeconds: dur,
      remainingSeconds: countUp ? 0 : dur,
      lastUpdatedAtMs: Date.now(),
    })
  }, [])

  // Next set of the workout, for the notification's "Validate set" button.
  const activeEntries = state.activeSession?.entries
  const editingLog = Boolean(state.activeSession?.editingLogId)
  const language = state.settings.language
  const notificationNextSet = useMemo(
    () =>
      describeNextSet(
        editingLog ? undefined : activeEntries,
        language === 'en',
        (id) => getExerciseById(id)?.name,
        formatFrenchNumber,
      ),
    [activeEntries, editingLog, language],
  )
  const nextSetRef = useRef(notificationNextSet)
  nextSetRef.current = notificationNextSet
  const toggleSetRef = useRef<(key: string, setId: string) => void>(() => {})
  const lastValidatedRef = useRef({ setId: '', atMs: 0 })

  // Rest timer + next set in the Android notification shade (setting, on by default).
  useRestTimerNotification({
    enabled: state.settings.restTimerNotificationEnabled ?? true,
    variant: 'material',
    timer: restTimer,
    workoutActive: Boolean(state.activeSession) && !editingLog,
    restEnabled: state.settings.restTimerEnabled ?? true,
    countUp: Boolean(state.settings.restTimerCountUp),
    alertSound: state.settings.restSoundEnabled !== false && state.settings.restNotificationSound !== 'silent',
    alertVibrate: state.settings.restVibrationEnabled !== false,
    lang: state.settings.language === 'en' ? 'en' : 'fr',
    workoutTitle: state.activeSession?.title,
    workoutStartedAtMs: state.activeSession ? workoutClockStartMs(state.activeSession) : undefined,
    nextSet: notificationNextSet,
    accentColor: state.settings.themeSeedColor,
    onAction: (action) => {
      if (action === 'minus') adjustRestTimer(-15)
      else if (action === 'plus') adjustRestTimer(15)
      else if (action === 'plus30') adjustRestTimer(30)
      else if (action === 'toggle') toggleRestTimer()
      else if (action === 'validate') {
        const next = nextSetRef.current
        if (!next?.canValidate) return
        // A second tap before the app has re-rendered would uncheck the set.
        const last = lastValidatedRef.current
        if (last.setId === next.setId && Date.now() - last.atMs < 3000) return
        lastValidatedRef.current = { setId: next.setId, atMs: Date.now() }
        toggleSetRef.current(next.entryKey, next.setId)
      } else resetRestTimer(restTimerRef.current.baseSeconds ?? restTimerRef.current.durationSeconds)
    },
  })

  // ==== Compte & synchro (offline-first : jamais bloquant) ====
  const [auth, setAuth] = useState<AuthState | null>(loadAuth)
  const snapshot = useMemo(
    () => snapshotOf(state),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      state.logs,
      state.templates,
      state.programFolders,
      state.customExercises,
      state.settings,
      state.bodyweightKg,
      state.bodyweightLog,
      state.pinnedGraphs,
      state.manual1RMs,
      state.exerciseNotes,
    ],
  )
  const snapshotRef = useRef(snapshot)
  snapshotRef.current = snapshot
  const getSnapshot = useCallback(() => snapshotRef.current, [])

  const applyRemote = useCallback(
    (docs: SyncDocWire[], meta: SyncMeta, preferLocal: boolean): Record<string, string> => {
      const box: { r?: ApplyResult } = {}
      // flushSync : l'état est appliqué avant que le moteur ne calcule le push.
      flushSync(() =>
        setState((prev) => {
          const r = applyPull(snapshotOf(prev), docs, meta, preferLocal)
          box.r = r
          return r.changed ? { ...prev, ...r.snapshot } : prev
        }),
      )
      return (box.r ?? applyPull(snapshotRef.current, docs, meta, preferLocal)).hashes
    },
    [],
  )

  const logout = useCallback(() => {
    clearAuth()
    setAuth(null)
  }, [])

  const onUnauthorized = useCallback(
    (reason: 'expired' | 'key-changed') => {
      const en = settingsRef.current.language === 'en'
      logout()
      if (reason === 'key-changed') {
        // Les données locales sont gardées : elles repartent au serveur après reconnexion.
        clearServerKey()
        toast.error(
          en
            ? 'The server key changed: enter the new key to sign in again'
            : 'La clé du serveur a changé : saisis la nouvelle clé pour te reconnecter',
        )
        return
      }
      toast.error(en ? 'Session expired, please sign in again' : 'Session expirée, reconnecte-toi')
    },
    [logout],
  )

  const engine = useSyncEngine({
    auth,
    enabled: state.dataMode === 'real',
    snapshot,
    getSnapshot,
    applyRemote,
    onUnauthorized,
  })
  const resetSync = engine.reset
  // Friends' new records: Android notification (background check) or toast (web).
  useFriendPrNotifications({
    enabled: state.dataMode === 'real' && (state.settings.friendPrNotificationsEnabled ?? true),
    account: auth?.username ?? null,
    token: auth?.token ?? null,
    lang: state.settings.language === 'en' ? 'en' : 'fr',
    exerciseNames: () => Object.fromEntries(getAllExercises(true).map((e) => [e.id, e.name])),
    nameOf: (id) => getExerciseById(id)?.name,
    show: ({ title, body }) => toast(title, { description: body, duration: 6000 }),
  })
  useAvatarSync(auth?.username ?? null, state.dataMode === 'real')
  useDisplayNameSync(
    auth?.username ?? null,
    state.dataMode === 'real',
    state.settings.displayName ?? '',
    (name) =>
      setState((prev) => ({ ...prev, settings: { ...prev.settings, displayName: name } })),
  )

  const completeAuth = useCallback((a: AuthState) => {
    saveAuth(a)
    const previousUser = loadSyncMeta().username
    const otherAccount = previousUser !== null && previousUser !== a.username
    if (otherAccount) {
      resetSync()
      // Sinon la photo du compte précédent serait envoyée sur celui-ci
      resetMyAvatar()
    }
    setState((prev) => {
      // Un autre compte ne doit pas hériter des données locales du précédent.
      if (prev.dataMode === 'real' && !otherAccount) return prev
      return { ...createEmptyState(prev.settings), dataMode: 'real' }
    })
    setActiveSessionOpen(false)
    setAuth(a)
  }, [resetSync])

  const login = useCallback(
    async (username: string, password: string) => {
      completeAuth(await apiLogin(username, password))
    },
    [completeAuth],
  )

  const register = useCallback(
    async (username: string, password: string) => {
      completeAuth(await apiRegister(username, password))
    },
    [completeAuth],
  )

  const value = useMemo<AppDataContextValue>(() => {
    const setBodyweightKg = (kg: number) =>
      setState((prev) => ({ ...prev, bodyweightKg: kg }))

    const addBodyweightEntry = (kg: number, date?: string) => {
      const day = date ?? toLocalIso(new Date()).slice(0, 10)
      setState((prev) => {
        const bodyweightLog = upsertBodyweightEntry(prev.bodyweightLog, kg, day)
        return {
          ...prev,
          bodyweightLog,
          bodyweightKg: latestBodyweightKg(bodyweightLog, kg),
        }
      })
    }

    const deleteBodyweightEntry = (date: string) => {
      setState((prev) => {
        const bodyweightLog = removeBodyweightEntry(prev.bodyweightLog, date)
        return {
          ...prev,
          bodyweightLog,
          bodyweightKg: latestBodyweightKg(bodyweightLog, prev.bodyweightKg),
        }
      })
    }

    const updateSettings = (patch: Partial<AppSettings>) => {
      setState((prev) => {
        const nextSettings: AppSettings = { ...prev.settings, ...patch }
        if (patch.restNotificationSound !== undefined) {
          nextSettings.restSoundEnabled = patch.restNotificationSound !== 'silent'
        } else if (patch.restSoundEnabled !== undefined) {
          nextSettings.restNotificationSound = patch.restSoundEnabled
            ? prev.settings.restNotificationSound === 'silent'
              ? 'double-beep'
              : prev.settings.restNotificationSound
            : 'silent'
        }
        return {
          ...prev,
          settings: nextSettings,
        }
      })
      if (typeof patch.defaultRestSeconds === 'number') {
        setRestTimer((prev) =>
          prev.running
            ? prev
            : {
                ...prev,
                durationSeconds: patch.defaultRestSeconds!,
                baseSeconds: undefined,
                remainingSeconds: settingsRef.current.restTimerCountUp
                  ? 0
                  : patch.defaultRestSeconds!,
              },
        )
      }
      if (typeof patch.restTimerCountUp === 'boolean') {
        const wasCountUp = settingsRef.current.restTimerCountUp
        setRestTimer((prev) =>
          prev.running
            ? settleRest(prev, wasCountUp)
            : {
                ...prev,
                remainingSeconds: patch.restTimerCountUp
                  ? 0
                  : prev.durationSeconds,
              },
        )
      }
    }

    const setManual1RM = (exerciseId: string, valueKg: number | null) => {
      setState((prev) => {
        const next = { ...prev.manual1RMs }
        if (valueKg === null || valueKg <= 0) delete next[exerciseId]
        else next[exerciseId] = valueKg
        return { ...prev, manual1RMs: next }
      })
    }

    const setExerciseNote = (exerciseId: string, note: string) => {
      setState((prev) => ({
        ...prev,
        exerciseNotes: { ...prev.exerciseNotes, [exerciseId]: note },
      }))
    }

    const createCustomExercise = (
      ex: Omit<ExerciseDefinition, 'id' | 'isCustom'>,
    ): ExerciseDefinition => {
      const created: ExerciseDefinition = {
        ...ex,
        id: `custom-ex-${Date.now().toString(36)}`,
        isCustom: true,
      }
      setState((prev) => ({
        ...prev,
        customExercises: [created, ...prev.customExercises],
      }))
      return created
    }

    const updateCustomExercise = (
      id: string,
      patch: Partial<Omit<ExerciseDefinition, 'id'>>,
    ) => {
      setState((prev) => ({
        ...prev,
        customExercises: prev.customExercises.map((ex) =>
          ex.id === id ? { ...ex, ...patch } : ex,
        ),
      }))
    }

    const deleteCustomExercise = (id: string) => {
      setState((prev) => ({
        ...prev,
        customExercises: prev.customExercises.filter((ex) => ex.id !== id),
      }))
    }

    const toggleFavoriteTemplate = (id: string) => {
      setState((prev) => ({
        ...prev,
        templates: prev.templates.map((t) =>
          t.id === id ? { ...t, favorite: !t.favorite } : t,
        ),
      }))
    }

    const createTemplate = (input: CreateTemplateInput): WorkoutTemplate => {
      const targetSets: Record<string, number> = {}
      for (const exId of input.exerciseIds) {
        targetSets[exId] = input.targetSetsPerExercise?.[exId] ?? 3
      }
      const created: WorkoutTemplate = {
        id: `tpl-${Date.now().toString(36)}`,
        name: input.name.trim(),
        colorId: input.colorId,
        favorite: input.favorite,
        exerciseIds: input.exerciseIds,
        targetSetsPerExercise: targetSets,
        overloadByExercise: input.overloadByExercise,
        supersetByExercise: input.supersetByExercise,
        notes: input.notes,
      }
      setState((prev) => ({
        ...prev,
        templates: [created, ...prev.templates],
      }))
      return created
    }

    const updateTemplate = (
      id: string,
      patch: Partial<CreateTemplateInput>,
    ) => {
      setState((prev) => ({
        ...prev,
        templates: prev.templates.map((tpl) => {
          if (tpl.id !== id) return tpl
          const nextExIds = patch.exerciseIds ?? tpl.exerciseIds
          const nextTargets: Record<string, number> = {
            ...tpl.targetSetsPerExercise,
            ...patch.targetSetsPerExercise,
          }
          for (const exId of nextExIds) {
            if (!nextTargets[exId]) nextTargets[exId] = 3
          }
          return {
            ...tpl,
            ...patch,
            name: patch.name ? patch.name.trim() : tpl.name,
            exerciseIds: nextExIds,
            targetSetsPerExercise: nextTargets,
          }
        }),
      }))
    }

    const duplicateTemplate = (id: string): WorkoutTemplate | null => {
      const src = state.templates.find((t) => t.id === id)
      if (!src) return null
      const copy: WorkoutTemplate = {
        ...src,
        id: `tpl-${Date.now().toString(36)}`,
        name: `${src.name} ${state.settings.language === 'en' ? '(copy)' : '(copie)'}`,
      }
      setState((prev) => ({
        ...prev,
        templates: [copy, ...prev.templates],
      }))
      return copy
    }

    const deleteTemplate = (id: string) => {
      setState((prev) => ({
        ...prev,
        templates: prev.templates.filter((t) => t.id !== id),
      }))
    }

    const reorderTemplates = (orderedIds: string[]) => {
      setState((prev) => {
        const byId = new Map(prev.templates.map((t) => [t.id, t]))
        const next = orderedIds
          .map((id) => byId.get(id))
          .filter((t): t is WorkoutTemplate => Boolean(t))
        return { ...prev, templates: next }
      })
    }

    const createProgramFolder = (
      folder: Omit<ProgramFolder, 'id'>,
    ): ProgramFolder => {
      const created: ProgramFolder = {
        ...folder,
        id: `prog-${Date.now().toString(36)}`,
      }
      setState((prev) => ({
        ...prev,
        programFolders: [created, ...prev.programFolders],
      }))
      return created
    }

    const updateProgramFolder = (
      id: string,
      patch: Partial<ProgramFolder>,
    ) => {
      setState((prev) => ({
        ...prev,
        programFolders: prev.programFolders.map((p) =>
          p.id === id ? { ...p, ...patch } : p,
        ),
      }))
    }

    const deleteProgramFolder = (id: string) => {
      setState((prev) => ({
        ...prev,
        programFolders: prev.programFolders.filter((p) => p.id !== id),
      }))
    }

    const logWorkout = (workout: Omit<LoggedWorkout, 'id'>): LoggedWorkout => {
      const created: LoggedWorkout = {
        ...workout,
        id: `log-${Date.now().toString(36)}`,
      }
      setState((prev) => ({
        ...prev,
        logs: [created, ...prev.logs],
        templates: workout.templateId
          ? prev.templates.map((t) =>
              t.id === workout.templateId
                ? { ...t, lastDoneAt: workout.startedAt }
                : t,
            )
          : prev.templates,
      }))
      return created
    }

    const importWorkoutsData = (
      workouts: LoggedWorkout[],
      newCustomExercises: ExerciseDefinition[] = [],
      options: ImportWorkoutsOptions = {},
    ) => {
      setState((prev) => {
        const repaired = new Map((options.repairedCustomExercises ?? []).map((e) => [e.id, e]))
        const customExercises = prev.customExercises.map((e) => repaired.get(e.id) ?? e)
        const existingCustomIds = new Set(customExercises.map((e) => e.id))
        const dedupedCustom = newCustomExercises.filter(
          (e) => !existingCustomIds.has(e.id),
        )
        // Same id = same workout (stable import ids): the new version wins.
        const importedIds = new Set(workouts.map((w) => w.id))
        const keptLogs = prev.logs.filter(
          (l) =>
            !importedIds.has(l.id) &&
            !(options.replacePreviousImports && l.id.startsWith('imp-')),
        )
        const logs = [...workouts, ...keptLogs].sort((a, b) =>
          b.startedAt.localeCompare(a.startedAt),
        )
        return {
          ...prev,
          customExercises: [...customExercises, ...dedupedCustom],
          logs,
        }
      })
    }

    const updateLoggedWorkoutColor = (
      logId: string,
      colorId: WorkoutColorToken,
    ) => {
      setState((prev) => ({
        ...prev,
        logs: prev.logs.map((l) => (l.id === logId ? { ...l, colorId } : l)),
      }))
    }

    const deleteLoggedWorkout = (logId: string) => {
      setState((prev) => ({
        ...prev,
        logs: prev.logs.filter((l) => l.id !== logId),
      }))
    }

    const isGraphPinned = (
      kind: PinnedGraphConfig['kind'],
      exerciseId?: string,
    ) =>
      state.pinnedGraphs.some(
        (g) => g.kind === kind && (g.exerciseId ?? '') === (exerciseId ?? ''),
      )

    const togglePinGraph = (config: Omit<PinnedGraphConfig, 'id'>) => {
      setState((prev) => {
        const exists = prev.pinnedGraphs.find(
          (g) =>
            g.kind === config.kind &&
            (g.exerciseId ?? '') === (config.exerciseId ?? ''),
        )
        if (exists) {
          return {
            ...prev,
            pinnedGraphs: prev.pinnedGraphs.filter((g) => g.id !== exists.id),
          }
        }
        return {
          ...prev,
          pinnedGraphs: [
            ...prev.pinnedGraphs,
            { ...config, id: `pin-${Date.now().toString(36)}` },
          ],
        }
      })
    }

    const movePinnedGraph = (id: string, direction: 'up' | 'down') => {
      setState((prev) => {
        const idx = prev.pinnedGraphs.findIndex((g) => g.id === id)
        if (idx < 0) return prev
        const targetIdx = direction === 'up' ? idx - 1 : idx + 1
        if (targetIdx < 0 || targetIdx >= prev.pinnedGraphs.length) return prev
        const copy = [...prev.pinnedGraphs]
        const [item] = copy.splice(idx, 1)
        copy.splice(targetIdx, 0, item)
        return { ...prev, pinnedGraphs: copy }
      })
    }

    const reorderPinnedGraphs = (orderedIds: string[]) => {
      setState((prev) => {
        const byId = new Map(prev.pinnedGraphs.map((g) => [g.id, g]))
        const next = orderedIds
          .map((id) => byId.get(id))
          .filter((g): g is PinnedGraphConfig => Boolean(g))
        return { ...prev, pinnedGraphs: next }
      })
    }

    // ==== ACTIVE WORKOUT SESSION ====
    const startActiveSession = (seed: StartSessionSeed) => {
      const startedAt = new Date()
      let entries: ActiveExerciseDraft[] = []
      let title = seed.title ??
        (getCatalogLanguage() === 'en' ? 'New free workout' : 'Nouvelle séance libre')
      let colorId: WorkoutColorToken = seed.colorId ?? 'indigo'
      let templateId = seed.template?.id

      if (seed.fromLog) {
        title = seed.fromLog.title
        colorId = seed.fromLog.colorId
        templateId = seed.fromLog.templateId
        entries = seed.fromLog.entries.map((e) => ({
          key: newEntryKey(e.exerciseId),
          exerciseId: e.exerciseId,
          supersetId: e.supersetId,
          note: e.note ?? state.exerciseNotes[e.exerciseId],
          sets: e.sets.map((s, idx) => ({
            ...s,
            ...carriedNote(s),
            id: newSetId('act', e.exerciseId, idx),
            setType: s.setType ?? (s.isWarmup ? 'warmup' : 'working'),
            completed: false,
          })),
        }))
      } else if (seed.template) {
        title = seed.template.name
        colorId = seed.template.colorId
        entries = seed.template.exerciseIds.map((exId, i, ids) => {
          const rule =
            seed.template?.overloadByExercise?.[exId] ??
            state.settings.defaultOverload
          return {
            key: newEntryKey(exId),
            exerciseId: exId,
            supersetId: seed.template?.supersetByExercise?.[exId],
            note: state.exerciseNotes[exId],
            overloadOverride: seed.template?.overloadByExercise?.[exId],
            sets: buildDraftSetsFromHistory(
              state.logs,
              exId,
              seed.template?.targetSetsPerExercise?.[exId] ?? 3,
              rule,
              ids.slice(0, i).filter((id) => id === exId).length,
            ),
          }
        })
      }

      entries = normalizeSupersets(entries)

      const session: ActiveWorkoutSession = {
        id: `session-${Date.now().toString(36)}`,
        templateId,
        title,
        colorId,
        startedAtIso: toLocalIso(startedAt),
        elapsedSeconds: 0,
        lastTickAtMs: startedAt.getTime(),
        paused: false,
        entries,
      }

      setState((prev) => ({ ...prev, activeSession: session }))
      resetRestTimer(state.settings.defaultRestSeconds)
      setActiveSessionOpen(true)
    }

    /**
     * Ouvre une séance déjà enregistrée dans l'écran de séance active, en mode
     * édition : séries cochées, chrono figé, "Terminer" remplace le log.
     */
    const startEditingLoggedWorkout = (logId: string): boolean => {
      if (state.activeSession) return false
      const log = state.logs.find((l) => l.id === logId)
      if (!log) return false
      const now = Date.now()
      const session: ActiveWorkoutSession = {
        id: `edit-${now.toString(36)}`,
        templateId: log.templateId,
        title: log.title,
        colorId: log.colorId,
        startedAtIso: log.startedAt,
        elapsedSeconds: log.durationMinutes * 60,
        paused: true,
        editingLogId: log.id,
        editDurationMinutes: log.durationMinutes,
        entries: log.entries.map((e) => ({
          key: newEntryKey(e.exerciseId),
          exerciseId: e.exerciseId,
          supersetId: e.supersetId,
          note: e.note,
          sets: e.sets.map((s, idx) => ({
            ...s,
            id: newSetId('edit', e.exerciseId, idx),
            setType: s.setType ?? (s.isWarmup ? 'warmup' : 'working'),
            completed: true,
          })),
        })),
      }
      setState((prev) => ({ ...prev, activeSession: session }))
      resetRestTimer(state.settings.defaultRestSeconds)
      setActiveSessionOpen(true)
      return true
    }

    const updateActiveSessionMeta = (
      patch: Partial<
        Pick<
          ActiveWorkoutSession,
          'title' | 'colorId' | 'paused' | 'startedAtIso' | 'editDurationMinutes'
        >
      >,
    ) => {
      // Pausing the workout pauses the rest timer too; resuming brings it back.
      if (state.activeSession && !state.activeSession.editingLogId) {
        if (patch.paused === true && !state.activeSession.paused && restTimerRef.current.running) {
          restPausedWithSessionRef.current = true
          const countUp = settingsRef.current.restTimerCountUp
          const now = Date.now()
          setRestTimer((prev) => ({ ...settleRest(prev, countUp, now), running: false, lastUpdatedAtMs: now }))
        } else if (patch.paused === false && state.activeSession.paused && restPausedWithSessionRef.current) {
          restPausedWithSessionRef.current = false
          setRestTimer((prev) => ({ ...prev, running: true, lastUpdatedAtMs: Date.now() }))
        }
      }
      setState((prev) => {
        if (!prev.activeSession) return prev
        const resumed = patch.paused === false && prev.activeSession.paused
        const pausing = patch.paused === true && !prev.activeSession.paused
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            ...patch,
            // Reprise après pause : le temps en pause ne doit pas être rattrapé
            ...(resumed ? { lastTickAtMs: Date.now() } : {}),
            ...(pausing ? { elapsedSeconds: sessionElapsedSeconds(prev.activeSession), lastTickAtMs: Date.now() } : {}),
          },
        }
      })
    }

    const cancelActiveSession = () => {
      setState((prev) => ({ ...prev, activeSession: null }))
      setActiveSessionOpen(false)
      resetRestTimer()
    }

    const buildTemplateFromSession = (
      session: ActiveWorkoutSession,
    ): WorkoutTemplate => {
      const targetSetsPerExercise: Record<string, number> = {}
      const overloadByExercise: Record<string, ProgressiveOverloadRule> = {}
      for (const entry of session.entries) {
        const workCount = entry.sets.filter((s) => s.setType !== 'warmup').length
        targetSetsPerExercise[entry.exerciseId] = Math.max(
          1,
          workCount || entry.sets.length,
        )
        if (entry.overloadOverride) {
          overloadByExercise[entry.exerciseId] = entry.overloadOverride
        }
      }
      return {
        id: `tpl-${Date.now().toString(36)}`,
        name: session.title.trim() || (getCatalogLanguage() === 'en' ? 'My workout' : 'Ma séance'),
        colorId: session.colorId,
        favorite: true,
        exerciseIds: session.entries.map((e) => e.exerciseId),
        targetSetsPerExercise,
        supersetByExercise: supersetMapFromItems(session.entries),
        overloadByExercise:
          Object.keys(overloadByExercise).length > 0
            ? overloadByExercise
            : undefined,
      }
    }

    const saveActiveSessionAsTemplate = (): WorkoutTemplate | null => {
      const session = state.activeSession
      if (!session || session.entries.length === 0) return null
      const tpl = buildTemplateFromSession(session)
      setState((prev) => ({
        ...prev,
        templates: [tpl, ...prev.templates],
      }))
      return tpl
    }

    const finishActiveSession = (options: FinishSessionOptions = {}): LoggedWorkout | null => {
      const { saveAsTemplate = false, includeUncheckedSets = false } = options
      const overrideDateIso = options.startedAtIso
      const session = state.activeSession
      if (!session) return null
      const notes = options.notes?.trim()
      const keepUnchecked = Boolean(session.editingLogId) || includeUncheckedSets

      const cleanEntries: LoggedExerciseEntry[] = session.entries
        .map((e) => {
          // En modification (ou si on valide tout à la fin), toute série avec des reps est conservée
          const validSets = e.sets
            .filter((s) => (keepUnchecked || s.completed) && s.reps > 0)
            .map(({ completed: _c, ...rest }) => ({
              ...rest,
              isWarmup: rest.setType === 'warmup',
            }))
          return {
            exerciseId: e.exerciseId,
            ...(e.supersetId ? { supersetId: e.supersetId } : {}),
            note: e.note,
            sets: validSets,
          }
        })
        .filter((e) => e.sets.length > 0)

      const finalEntries = normalizeSupersets(cleanEntries)
      if (finalEntries.length === 0) return null

      // Mode édition : on remplace le log existant (même id) sans toucher au reste
      if (session.editingLogId) {
        const original = state.logs.find((l) => l.id === session.editingLogId)
        if (original) {
          const durationMinutes = Math.max(
            1,
            Math.round(options.durationMinutes ?? session.editDurationMinutes ?? original.durationMinutes),
          )
          const updated: LoggedWorkout = {
            ...original,
            title: session.title.trim() || original.title,
            colorId: session.colorId,
            startedAt: overrideDateIso ?? session.startedAtIso,
            durationMinutes,
            kcal:
              original.durationMinutes === durationMinutes
                ? original.kcal
                : Math.round(durationMinutes * 5),
            entries: finalEntries,
            ...('notes' in options ? { notes: notes || undefined } : {}),
            ...('checkIn' in options ? { checkIn: options.checkIn } : {}),
          }
          setState((prev) => ({
            ...prev,
            logs: prev.logs.map((l) => (l.id === updated.id ? updated : l)),
            activeSession: null,
          }))
          setActiveSessionOpen(false)
          resetRestTimer()
          return updated
        }
      }

      const durationMinutes = Math.max(1, Math.round(options.durationMinutes ?? sessionElapsedSeconds(session) / 60))
      const createdTpl = saveAsTemplate
        ? buildTemplateFromSession(session)
        : null
      const created: LoggedWorkout = {
        id: `log-${Date.now().toString(36)}`,
        templateId: createdTpl?.id ?? session.templateId,
        title: session.title.trim() ||
          (getCatalogLanguage() === 'en' ? 'Free workout' : 'Séance libre'),
        colorId: session.colorId,
        startedAt: overrideDateIso ?? session.startedAtIso,
        durationMinutes,
        kcal: Math.round(durationMinutes * 5),
        entries: finalEntries,
        ...(notes ? { notes } : {}),
        ...(options.checkIn ? { checkIn: options.checkIn } : {}),
      }

      setState((prev) => {
        const nextNotes = { ...prev.exerciseNotes }
        for (const e of session.entries) {
          if (e.note?.trim()) nextNotes[e.exerciseId] = e.note.trim()
        }
        const nextTemplates = createdTpl
          ? [createdTpl, ...prev.templates]
          : created.templateId
            ? prev.templates.map((t) =>
                t.id === created.templateId
                  ? { ...t, lastDoneAt: created.startedAt }
                  : t,
              )
            : prev.templates
        return {
          ...prev,
          logs: [created, ...prev.logs],
          exerciseNotes: nextNotes,
          templates: nextTemplates,
          activeSession: null,
        }
      })

      setActiveSessionOpen(false)
      resetRestTimer()
      return created
    }

    const addExerciseToActiveSession = (exerciseId: string) => {
      setState((prev) => {
        if (!prev.activeSession) return prev
        // The same exercise may be added again (e.g. raises, triceps, raises).
        const sets = buildDraftSetsFromHistory(
          prev.logs,
          exerciseId,
          3,
          prev.settings.defaultOverload,
          prev.activeSession.entries.filter((e) => e.exerciseId === exerciseId).length,
        )
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            entries: [
              ...prev.activeSession.entries,
              {
                key: newEntryKey(exerciseId),
                exerciseId,
                note: prev.exerciseNotes[exerciseId],
                sets,
              },
            ],
          },
        }
      })
    }

    const replaceActiveExercise = (
      key: string,
      newExerciseId: string,
    ) => {
      setState((prev) => {
        if (!prev.activeSession) return prev
        const sets = buildDraftSetsFromHistory(
          prev.logs,
          newExerciseId,
          3,
          prev.settings.defaultOverload,
        )
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            entries: prev.activeSession.entries.map((e) =>
              entryKey(e) === key
                ? {
                    key: newEntryKey(newExerciseId),
                    exerciseId: newExerciseId,
                    supersetId: e.supersetId,
                    note: prev.exerciseNotes[newExerciseId],
                    sets,
                  }
                : e,
            ),
          },
        }
      })
    }

    const removeActiveExercise = (key: string) => {
      setState((prev) => {
        if (!prev.activeSession) return prev
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            entries: normalizeSupersets(
              prev.activeSession.entries.filter(
                (e) => entryKey(e) !== key,
              ),
            ),
          },
        }
      })
    }

    const reorderActiveExercises = (orderedKeys: string[]) => {
      setState((prev) => {
        if (!prev.activeSession) return prev
        const map = new Map(
          prev.activeSession.entries.map((e) => [entryKey(e), e]),
        )
        const next = orderedKeys
          .map((id) => map.get(id))
          .filter((e): e is ActiveExerciseDraft => Boolean(e))
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            entries: normalizeSupersets(next),
          },
        }
      })
    }

    const linkActiveExerciseWithNext = (key: string) => {
      setState((prev) => {
        if (!prev.activeSession) return prev
        const entries = prev.activeSession.entries
        const idx = entries.findIndex((e) => entryKey(e) === key)
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            entries: linkWithNext(entries, idx),
          },
        }
      })
    }

    const unlinkActiveExercise = (key: string) => {
      setState((prev) => {
        if (!prev.activeSession) return prev
        const entries = prev.activeSession.entries
        const idx = entries.findIndex((e) => entryKey(e) === key)
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            entries: unlinkAt(entries, idx),
          },
        }
      })
    }

    const updateActiveExerciseNote = (key: string, note: string) => {
      setState((prev) => {
        if (!prev.activeSession) return prev
        const exerciseId = prev.activeSession.entries.find(
          (e) => entryKey(e) === key,
        )?.exerciseId
        if (!exerciseId) return prev
        return {
          ...prev,
          exerciseNotes: { ...prev.exerciseNotes, [exerciseId]: note },
          activeSession: {
            ...prev.activeSession,
            entries: prev.activeSession.entries.map((e) =>
              entryKey(e) === key ? { ...e, note } : e,
            ),
          },
        }
      })
    }

    const updateActiveExerciseOverload = (
      key: string,
      rule: ProgressiveOverloadRule,
    ) => {
      setState((prev) => {
        if (!prev.activeSession) return prev
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            entries: prev.activeSession.entries.map((e) =>
              entryKey(e) === key ? { ...e, overloadOverride: rule } : e,
            ),
          },
        }
      })
    }

    const updateActiveExerciseRest = (
      key: string,
      seconds?: number,
    ) => {
      setState((prev) => {
        if (!prev.activeSession) return prev
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            entries: prev.activeSession.entries.map((e) =>
              entryKey(e) === key
                ? { ...e, restSecondsOverride: seconds }
                : e,
            ),
          },
        }
      })
    }

    const addSetToActiveExercise = (
      key: string,
      setType: SetType = 'working',
    ) => {
      setState((prev) => {
        if (!prev.activeSession) return prev
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            entries: prev.activeSession.entries.map((e) => {
              if (entryKey(e) !== key) return e
              const last =
                setType === 'warmup'
                  ? e.sets.find((s) => s.setType === 'warmup')
                  : e.sets[e.sets.length - 1]
              const newSet: ActiveSetDraft = {
                id: newSetId('act', e.exerciseId, e.sets.length),
                reps: setType === 'warmup' ? 10 : (last?.reps ?? 10),
                weightKg:
                  setType === 'warmup'
                    ? Math.round(((last?.weightKg ?? 40) * 0.5) / 2.5) * 2.5
                    : (last?.weightKg ?? 40),
                setType,
                isWarmup: setType === 'warmup',
                completed: false,
              }
              if (setType === 'warmup') {
                const firstWorkingIdx = e.sets.findIndex(
                  (s) => s.setType !== 'warmup',
                )
                const idx =
                  firstWorkingIdx < 0 ? e.sets.length : firstWorkingIdx
                const nextSets = [...e.sets]
                nextSets.splice(idx, 0, newSet)
                return { ...e, sets: nextSets }
              }
              return { ...e, sets: [...e.sets, newSet] }
            }),
          },
        }
      })
    }

    const addWarmupRampToActiveExercise = (key: string) => {
      setState((prev) => {
        if (!prev.activeSession) return prev
        const target = prev.activeSession.entries.find((e) => entryKey(e) === key)
        if (!target) return prev
        const def = getExerciseById(target.exerciseId)
        const floorBar =
          def?.category === 'barbell' ? prev.settings.defaultBarWeightKg : 0
        const step = Math.max(0.5, prev.settings.weightRoundStepKg || 2.5)
        const configuredSteps =
          prev.settings.warmupRampSteps?.length > 0
            ? prev.settings.warmupRampSteps
            : DEFAULT_WARMUP_RAMP_STEPS

        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            entries: prev.activeSession.entries.map((e) => {
              if (entryKey(e) !== key) return e
              const workingWeight =
                e.sets.find((s) => s.setType !== 'warmup' && s.weightKg > 0)
                  ?.weightKg ??
                e.sets.find((s) => s.setType !== 'warmup')?.weightKg ??
                60
              const ramp = computeWarmupRamp(
                workingWeight,
                floorBar,
                step,
                configuredSteps,
              )
              const warmups: ActiveSetDraft[] = ramp.map((r, i) => ({
                id: newSetId('act-wu', e.exerciseId, i),
                weightKg: r.weightKg,
                reps: r.reps,
                setType: 'warmup',
                isWarmup: true,
                completed: false,
              }))
              return { ...e, sets: [...warmups, ...e.sets] }
            }),
          },
        }
      })
    }

    const updateActiveSet = (
      key: string,
      setId: string,
      patch: Partial<ActiveSetDraft>,
    ) => {
      setState((prev) => {
        if (!prev.activeSession) return prev
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            entries: prev.activeSession.entries.map((e) => {
              if (entryKey(e) !== key) return e
              return {
                ...e,
                sets: e.sets.map((s) => {
                  if (s.id !== setId) return s
                  const nextType = patch.setType ?? s.setType ?? 'working'
                  return {
                    ...s,
                    ...patch,
                    setType: nextType,
                    isWarmup: nextType === 'warmup',
                  }
                }),
              }
            }),
          },
        }
      })
    }

    const toggleActiveSetCompleted = (key: string, setId: string) => {
      const sessionEntries = state.activeSession?.entries ?? []
      const entryIdx = sessionEntries.findIndex((e) => entryKey(e) === key)
      // Lu depuis l'etat courant (pas depuis l'updater, qui peut etre differe)
      const currentSet = sessionEntries[entryIdx]?.sets.find((s) => s.id === setId)
      const becameCompleted = Boolean(currentSet) && !currentSet?.completed
      const restOverride = sessionEntries[entryIdx]?.restSecondsOverride
      const exerciseId = sessionEntries[entryIdx]?.exerciseId ?? ''
      // Superset : pas de repos tant que le dernier exercice du groupe n'est pas fait
      const skipRest = entryIdx >= 0 && !isLastInGroup(sessionEntries, entryIdx)

      setState((prev) => {
        if (!prev.activeSession) return prev
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            entries: prev.activeSession.entries.map((e) => {
              if (entryKey(e) !== key) return e
              return {
                ...e,
                sets: e.sets.map((s) => {
                  if (s.id !== setId) return s
                  return { ...s, completed: !s.completed }
                }),
              }
            }),
          },
        }
      })

      if (
        becameCompleted &&
        !skipRest &&
        !state.activeSession?.editingLogId &&
        settingsRef.current.restTimerEnabled &&
        settingsRef.current.autoStartRestOnCheck
      ) {
        const exerciseDefault =
          settingsRef.current.restSecondsByExercise?.[exerciseId]
        startRestTimer(
          restOverride ??
            exerciseDefault ??
            settingsRef.current.defaultRestSeconds,
        )
      }
    }

    const removeActiveSet = (key: string, setId: string) => {
      setState((prev) => {
        if (!prev.activeSession) return prev
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            entries: prev.activeSession.entries.map((e) =>
              entryKey(e) === key
                ? { ...e, sets: e.sets.filter((s) => s.id !== setId) }
                : e,
            ),
          },
        }
      })
    }

    /** Remplace toutes les données par la démo (réglages conservés). */
    const loadDemoData = () => {
      localStorage.removeItem(STORAGE_KEY_V1)
      resetSync()
      setState((prev) => createDemoState(prev.settings))
      setActiveSessionOpen(false)
      resetRestTimer()
    }

    /** Efface tout (séances, modèles, réglages) et revient à l'écran d'accueil. */
    const eraseAllData = () => {
      localStorage.removeItem(STORAGE_KEY_V2)
      localStorage.removeItem(STORAGE_KEY_V1)
      // Sinon les ids disparus deviendraient des suppressions envoyées au serveur
      clearAuth()
      clearServerKey()
      clearSyncMeta()
      clearRescue()
      clearAvatars()
      resetSync()
      setAuth(null)
      setState(createEmptyState())
      setActiveSessionOpen(false)
      resetRestTimer(DEFAULT_APP_SETTINGS.defaultRestSeconds)
    }

    const completeOnboarding = (input: OnboardingInput) => {
      setState((prev) => {
        const settings: AppSettings = {
          ...prev.settings,
          displayName: input.displayName.trim(),
          weeklyWorkoutGoal: input.weeklyWorkoutGoal,
        }
        if (input.mode === 'demo') {
          return createDemoState(settings)
        }
        return {
          ...createEmptyState(settings, input.bodyweightKg),
          bodyweightLog: [{ date: toLocalIso(new Date()).slice(0, 10), kg: input.bodyweightKg }],
          customExercises: input.importedCustomExercises ?? [],
          logs: input.importedLogs ?? [],
          dataMode: 'real',
        }
      })
    }

    /**
     * Suit un programme rapide : ajoute ses séances-modèles manquantes
     * (compte vierge) puis crée le dossier de programme.
     */
    const followQuickProgram = (
      program: ProgramSummary,
      frequencyLabel: string,
    ): ProgramFolder | null => {
      if (
        state.programFolders.some(
          (p) => p.name.toLowerCase() === program.name.toLowerCase(),
        )
      ) {
        return null
      }
      const missingTemplates = program.templateIds
        .filter((tid) => !state.templates.some((tpl) => tpl.id === tid))
        .map((tid) => INITIAL_WORKOUT_TEMPLATES.find((tpl) => tpl.id === tid))
        .filter((tpl): tpl is WorkoutTemplate => Boolean(tpl))
        .map((tpl) => ({ ...tpl, lastDoneAt: undefined }))

      const folder: ProgramFolder = {
        id: `prog-${Date.now().toString(36)}`,
        name: program.name,
        frequency: frequencyLabel,
        colorId: program.colorId,
        templateIds: program.templateIds,
        weeksCount: program.weeksCount,
        currentWeek: 1,
      }
      setState((prev) => ({
        ...prev,
        templates: [...prev.templates, ...missingTemplates],
        programFolders: [folder, ...prev.programFolders],
      }))
      return folder
    }

    /** Annulation d'une suppression de séance (toast "Annuler"). */
    const restoreLoggedWorkout = (workout: LoggedWorkout) => {
      setState((prev) =>
        prev.logs.some((l) => l.id === workout.id)
          ? prev
          : { ...prev, logs: [workout, ...prev.logs] },
      )
    }

    return {
      templates: state.templates,
      logs: state.logs,
      pinnedGraphs: state.pinnedGraphs,
      bodyweightKg: state.bodyweightKg,
      bodyweightLog: state.bodyweightLog,
      customExercises: state.customExercises,
      programFolders: state.programFolders,
      manual1RMs: state.manual1RMs,
      exerciseNotes: state.exerciseNotes,
      settings: state.settings,
      activeSession: state.activeSession,
      activeSessionOpen,
      restTimer,
      referenceNow,
      setBodyweightKg,
      addBodyweightEntry,
      deleteBodyweightEntry,
      updateSettings,
      setManual1RM,
      setExerciseNote,
      createCustomExercise,
      updateCustomExercise,
      deleteCustomExercise,
      toggleFavoriteTemplate,
      createTemplate,
      updateTemplate,
      duplicateTemplate,
      deleteTemplate,
      reorderTemplates,
      createProgramFolder,
      updateProgramFolder,
      deleteProgramFolder,
      logWorkout,
      importWorkoutsData,
      updateLoggedWorkoutColor,
      deleteLoggedWorkout,
      isGraphPinned,
      togglePinGraph,
      movePinnedGraph,
      reorderPinnedGraphs,
      setActiveSessionOpen,
      startActiveSession,
      updateActiveSessionMeta,
      cancelActiveSession,
      finishActiveSession,
      saveActiveSessionAsTemplate,
      addExerciseToActiveSession,
      replaceActiveExercise,
      removeActiveExercise,
      reorderActiveExercises,
      linkActiveExerciseWithNext,
      unlinkActiveExercise,
      updateActiveExerciseNote,
      updateActiveExerciseOverload,
      updateActiveExerciseRest,
      addSetToActiveExercise,
      addWarmupRampToActiveExercise,
      updateActiveSet,
      toggleActiveSetCompleted,
      removeActiveSet,
      startRestTimer,
      toggleRestTimer,
      adjustRestTimer,
      resetRestTimer,
      dataMode: state.dataMode,
      loadDemoData,
      eraseAllData,
      completeOnboarding,
      followQuickProgram,
      restoreLoggedWorkout,
      startEditingLoggedWorkout,
      authUsername: auth?.username ?? null,
      syncStatus: engine.status,
      lastSyncedAt: engine.lastSyncedAt,
      login,
      register,
      logout,
      syncNow: () => void engine.syncNow(),
      // Déconnexion = dernière synchro puis effacement local (les données restent
      // sur le serveur). Refusée si la synchro échoue, pour ne rien perdre.
      signOut: async () => {
        if (state.dataMode === 'real') {
          let ok = await engine.syncNow()
          // Une synchro auto peut être en cours : on réessaie brièvement
          for (let i = 0; !ok && i < 6 && navigator.onLine; i++) {
            await new Promise((r) => setTimeout(r, 500))
            ok = await engine.syncNow()
          }
          if (!ok) return false
        }
        eraseAllData()
        return true
      },
    }
  }, [
    auth,
    engine.status,
    engine.lastSyncedAt,
    engine.syncNow,
    login,
    register,
    logout,
    resetSync,
    state,
    activeSessionOpen,
    restTimer,
    referenceNow,
    startRestTimer,
    toggleRestTimer,
    adjustRestTimer,
    resetRestTimer,
  ])
  toggleSetRef.current = value.toggleActiveSetCompleted

  return (
    <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
  )
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext)
  if (!ctx) {
    throw new Error('useAppData must be used inside AppDataProvider')
  }
  return ctx
}
