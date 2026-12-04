import { useRef, useState } from 'react'
import {
  ArrowLeft,
  BarChart3,
  Calculator,
  Calendar,
  ChevronRight,
  Clock,
  Disc,
  Download,
  Flame,
  Gauge,
  Globe,
  Maximize2,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
  Upload,
  UserCheck,
  Volume2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Drawer } from 'vaul'
import { AppDrawerPortal } from '@/components/layout/AppDrawerPortal'
import { BentoBox } from '@/components/ui/BentoBox'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { RestTimerKeypadDrawer } from '@/components/workout/RestTimerKeypadDrawer'
import {
  getAllExercises,
  getExerciseById,
  matchesExerciseQuery,
} from '@/data/exerciseCatalog'
import { WORKOUT_COLORS } from '@/data/workoutColors'
import {
  exportLogsToCsv,
  parseStrengthLogCsv,
  triggerFileDownload,
} from '@/lib/csvExchange'
import {
  BARBELL_OPTIONS,
  computeWarmupRamp,
  DEFAULT_PLATES_KG,
  DEFAULT_WARMUP_RAMP_STEPS,
  formatRestMMSS,
  playRestTimerBeep,
  REST_NOTIFICATION_SOUNDS,
  WARMUP_RAMP_PRESETS,
} from '@/lib/workoutTools'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'

export type SettingsSubPage =
  | 'root'
  | 'muscle-map'
  | 'timer'
  | 'round-off'
  | 'warmup-ramp'
  | 'overload'
  | 'colors'

interface SettingsViewProps {
  initialSubPage?: SettingsSubPage
  onBack: () => void
  onOpenCalculators?: () => void
}

const ROUND_STEPS = [0.5, 1.25, 2.5]

export function SettingsView({
  initialSubPage = 'root',
  onBack,
  onOpenCalculators,
}: SettingsViewProps) {
  const {
    settings,
    logs,
    templates,
    customExercises,
    updateSettings,
    importWorkoutsData,
  } = useAppData()
  const { t, lang } = useI18n()

  const [subPage, setSubPage] = useState<SettingsSubPage>(initialSubPage)
  const [warmupPreviewKg, setWarmupPreviewKg] = useState(100)
  const [timerKeypadTarget, setTimerKeypadTarget] = useState<
    | { mode: 'default'; seconds: number }
    | { mode: 'exercise'; exerciseId: string; title: string; seconds: number }
    | null
  >(null)
  const [soundPickerOpen, setSoundPickerOpen] = useState(false)
  const [exerciseRestPickerOpen, setExerciseRestPickerOpen] = useState(false)
  const [exerciseRestSearch, setExerciseRestSearch] = useState('')
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [importPreview, setImportPreview] = useState<{
    workoutsCount: number
    setsCount: number
    newExercisesCount: number
    rawText: string
  } | null>(null)

  const togglePlate = (plate: number) => {
    const exists = settings.availablePlatesKg.includes(plate)
    const next = exists
      ? settings.availablePlatesKg.filter((p) => p !== plate)
      : [...settings.availablePlatesKg, plate].sort((a, b) => b - a)
    updateSettings({ availablePlatesKg: next })
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const parsed = parseStrengthLogCsv(text)
      if (parsed.workouts.length === 0) {
        toast.error(t('Aucune séance détectée dans ce fichier CSV', 'No workouts detected in this CSV file'))
        return
      }
      setImportPreview({
        workoutsCount: parsed.workouts.length,
        setsCount: parsed.setsCount,
        newExercisesCount: parsed.newCustomExercises.length,
        rawText: text,
      })
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t('Erreur de lecture du CSV', 'Could not read the CSV'),
      )
    } finally {
      e.target.value = ''
    }
  }

  const confirmCsvImport = () => {
    if (!importPreview) return
    const parsed = parseStrengthLogCsv(importPreview.rawText)
    importWorkoutsData(parsed.workouts, parsed.newCustomExercises)
    toast.success(
      t(
        `${parsed.workouts.length} séances et ${parsed.setsCount} séries importées`,
        `${parsed.workouts.length} workouts and ${parsed.setsCount} sets imported`,
      ),
    )
    setImportPreview(null)
  }

  const renderSubHeader = (title: string, subtitle: string) => (
    <header className="flex items-center gap-3 pt-2">
      <button
        type="button"
        onClick={() => setSubPage('root')}
        aria-label={t('Retour aux paramètres', 'Back to settings')}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-[#18181b] text-white active:scale-95"
      >
        <ArrowLeft className="h-5 w-5" />
      </button>
      <div>
        <h1 className="text-[21px] font-bold tracking-tight text-white">
          {title}
        </h1>
        <p className="text-xs text-zinc-500">{subtitle}</p>
      </div>
    </header>
  )

  if (subPage === 'timer') {
    const restMap = settings.restSecondsByExercise ?? {}
    const exerciseRestEntries = Object.entries(restMap)
      .map(([exId, secs]) => ({
        exerciseId: exId,
        name: getExerciseById(exId)?.name ?? exId,
        seconds: secs,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, lang))

    const allCatalog = getAllExercises()
    const filteredForRest = allCatalog.filter((ex) =>
      matchesExerciseQuery(ex, exerciseRestSearch),
    )

    const currentSound = settings.restNotificationSound ?? 'double-beep'
    const currentSoundLabel =
      REST_NOTIFICATION_SOUNDS.find((s) => s.id === currentSound)?.label ??
      t('Double bip', 'Double beep')

    const setExerciseRest = (exerciseId: string, seconds: number) => {
      updateSettings({
        restSecondsByExercise: {
          ...restMap,
          [exerciseId]: Math.max(5, seconds),
        },
      })
    }

    const removeExerciseRest = (exerciseId: string) => {
      const next = { ...restMap }
      delete next[exerciseId]
      updateSettings({ restSecondsByExercise: next })
    }

    return (
      <div className="space-y-4 pb-6">
        {renderSubHeader(t('Chronomètre', 'Timer'), t('Repos, affichage et alertes', 'Rest, display and alerts'))}

        {/* Interrupteur maître (fidèle à Activate set timer) */}
        <BentoBox span={2} className="p-0">
          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <p className="text-[14px] font-medium text-white">
              {t('Activer le chronomètre de repos', 'Enable rest timer')}
            </p>
            <ToggleSwitch
              checked={settings.restTimerEnabled ?? true}
              ariaLabel={t('Activer le chronomètre de repos', 'Enable rest timer')}
              onChange={(checked) =>
                updateSettings({ restTimerEnabled: checked })
              }
            />
          </div>
        </BentoBox>

        {/* Paramètres principaux du chronomètre */}
        <BentoBox span={2} className="divide-y divide-white/[0.06] p-0 text-xs">
          <button
            type="button"
            onClick={() =>
              setTimerKeypadTarget({
                mode: 'default',
                seconds: settings.defaultRestSeconds,
              })
            }
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors active:bg-white/[0.03]"
          >
            <div>
              <p className="text-[14px] font-medium text-white">{t('Repos', 'Rest')}</p>
              <p className="text-zinc-500">
                {t('Durée souhaitée entre chaque série', 'Desired time between sets')}
              </p>
            </div>
            <span className="text-[15px] font-bold text-white tabular-nums">
              {formatRestMMSS(settings.defaultRestSeconds)}
            </span>
          </button>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div>
              <p className="text-[14px] font-medium text-white">
                {t('Démarrage automatique', 'Auto-start')}
              </p>
              <p className="text-zinc-500">
                {t("Lance le chrono dès qu'une série est cochée", 'Starts the timer as soon as a set is checked')}
              </p>
            </div>
            <ToggleSwitch
              checked={settings.autoStartRestOnCheck}
              ariaLabel={t('Démarrage automatique du chrono', 'Auto-start timer')}
              onChange={(checked) =>
                updateSettings({ autoStartRestOnCheck: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div>
              <p className="text-[14px] font-medium text-white">
                {t('Compte croissant', 'Count up')}
              </p>
              <p className="text-zinc-500">
                {t("Compte en montant jusqu'à l'arrêt ou au cochage suivant", 'Counts up until stopped or the next check')}
              </p>
            </div>
            <ToggleSwitch
              checked={Boolean(settings.restTimerCountUp)}
              ariaLabel={t('Compte croissant', 'Count up')}
              onChange={(checked) =>
                updateSettings({ restTimerCountUp: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div>
              <p className="text-[14px] font-medium text-white">
                {t('Afficher la barre de progression', 'Show progress bar')}
              </p>
              <p className="text-zinc-500">
                {t('Remplissage visuel au fil du décompte', 'Visual fill as the countdown runs')}
              </p>
            </div>
            <ToggleSwitch
              checked={settings.restTimerShowProgress ?? true}
              ariaLabel={t('Afficher la barre de progression', 'Show progress bar')}
              onChange={(checked) =>
                updateSettings({ restTimerShowProgress: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div>
              <p className="text-[14px] font-medium text-white">{t('Chrono XL', 'Large timer')}</p>
              <p className="text-zinc-500">
                {t("Format agrandi en séance et sur l'accueil", 'Larger format in workout and on home')}
              </p>
            </div>
            <ToggleSwitch
              checked={settings.largeActiveWorkoutBar}
              ariaLabel={t('Agrandir le compteur et la barre de séance active', 'Enlarge the counter and active workout bar')}
              onChange={(checked) =>
                updateSettings({ largeActiveWorkoutBar: checked })
              }
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
              <button
                type="button"
                onClick={() => setSoundPickerOpen((v) => !v)}
                className="flex-1 text-left"
              >
                <p className="text-[14px] font-medium text-white">
                  {t('Son de notification', 'Notification sound')}
                </p>
                <p className="text-zinc-500">{currentSoundLabel}</p>
              </button>
              <div className="flex items-center gap-2">
                {currentSound !== 'silent' && (
                  <button
                    type="button"
                    onClick={() => playRestTimerBeep(currentSound)}
                    aria-label={t('Tester le son', 'Test sound')}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.06] text-zinc-300 hover:text-white"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSoundPickerOpen((v) => !v)}
                  aria-label={t('Choisir le son de notification', 'Choose notification sound')}
                  className="flex h-7 w-6 items-center justify-center text-zinc-500"
                >
                  <ChevronRight
                    className={cn(
                      'h-4 w-4 transition-transform',
                      soundPickerOpen && 'rotate-90',
                    )}
                  />
                </button>
              </div>
            </div>

            {soundPickerOpen && (
              <div className="grid grid-cols-2 gap-1.5 border-t border-white/[0.05] bg-black/30 px-4 py-3">
                {REST_NOTIFICATION_SOUNDS.map((opt) => {
                  const active = currentSound === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        updateSettings({ restNotificationSound: opt.id })
                        if (opt.id !== 'silent') playRestTimerBeep(opt.id)
                      }}
                      className={cn(
                        'rounded-full border px-3 py-1.5 font-semibold transition-colors',
                        active
                          ? 'border-white bg-white text-black'
                          : 'border-white/[0.08] bg-[#141418] text-zinc-300',
                      )}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div>
              <p className="text-[14px] font-medium text-white">{t('Vibration', 'Vibration')}</p>
              <p className="text-zinc-500">{t('Signal haptique fin de repos', 'Haptic signal at end of rest')}</p>
            </div>
            <ToggleSwitch
              checked={settings.restVibrationEnabled}
              ariaLabel={t('Vibration fin de repos', 'End-of-rest vibration')}
              onChange={(checked) =>
                updateSettings({ restVibrationEnabled: checked })
              }
            />
          </div>

          <div className="px-4 py-3 text-[11px] leading-relaxed text-zinc-500">
            {t('En mode silencieux sur téléphone, les alertes sonores du navigateur peuvent être coupées.', 'In silent mode on phones, browser sound alerts may be muted.')}
          </div>
        </BentoBox>

        {/* Temps de repos par exercice (Resting time for different exercises) */}
        <BentoBox span={2} className="divide-y divide-white/[0.06] p-0 text-xs">
          <div className="px-4 py-3.5">
            <p className="text-[14px] font-medium text-white">
              {t('Temps de repos par exercice', 'Rest time per exercise')}
            </p>
            <p className="mt-0.5 text-zinc-500">
              {t('Durée dédiée appliquée automatiquement en séance.', 'Dedicated duration applied automatically during workouts.')}
            </p>
          </div>

          {exerciseRestEntries.map((item) => (
            <div
              key={item.exerciseId}
              className="flex items-center justify-between gap-2 px-4 py-3"
            >
              <span className="truncate text-[13px] font-medium text-white">
                {item.name}
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setTimerKeypadTarget({
                      mode: 'exercise',
                      exerciseId: item.exerciseId,
                      title: item.name,
                      seconds: item.seconds,
                    })
                  }
                  className="rounded-full border border-white/[0.08] bg-black/45 px-2.5 py-1 text-xs font-bold text-white tabular-nums"
                >
                  {formatRestMMSS(item.seconds)}
                </button>
                <button
                  type="button"
                  onClick={() => removeExerciseRest(item.exerciseId)}
                  aria-label={t(`Supprimer le repos pour ${item.name}`, `Remove rest time for ${item.name}`)}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-500 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </BentoBox>

        <button
          type="button"
          onClick={() => {
            setExerciseRestSearch('')
            setExerciseRestPickerOpen(true)
          }}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-white/12 bg-[#16161b] text-sm font-semibold text-white transition-transform active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          {t('Ajouter un exercice', 'Add an exercise')}
        </button>

        {/* Tiroir pavé numérique pour éditer la durée globale ou d'un exercice */}
        <RestTimerKeypadDrawer
          open={timerKeypadTarget !== null}
          onOpenChange={(open) => {
            if (!open) setTimerKeypadTarget(null)
          }}
          initialSeconds={
            timerKeypadTarget?.seconds ?? settings.defaultRestSeconds
          }
          title={
            timerKeypadTarget?.mode === 'exercise'
              ? timerKeypadTarget.title
              : t('Repos par défaut', 'Default rest')
          }
          onConfirm={(secs) => {
            if (!timerKeypadTarget) return
            if (timerKeypadTarget.mode === 'default') {
              updateSettings({ defaultRestSeconds: secs })
            } else {
              setExerciseRest(timerKeypadTarget.exerciseId, secs)
            }
          }}
        />

        {/* Sélecteur d'exercice pour temps de repos personnalisé */}
        <Drawer.Root
          open={exerciseRestPickerOpen}
          onOpenChange={setExerciseRestPickerOpen}
        >
          <AppDrawerPortal>
            <Drawer.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs" />
            <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[min(80dvh,calc(100%-3.25rem))] max-w-md flex-col rounded-t-[28px] border-t border-white/10 bg-[#0d0d10] px-4 pt-3 pb-safe outline-none">
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/20" />
              <div className="mb-3 flex items-center justify-between">
                <Drawer.Title className="text-[17px] font-bold text-white">
                  {t('Choisir un exercice', 'Choose an exercise')}
                </Drawer.Title>
                <button
                  type="button"
                  onClick={() => setExerciseRestPickerOpen(false)}
                  aria-label="Fermer"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-zinc-400"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <Drawer.Description className="sr-only">
                {t('Sélectionner un exercice pour lui attribuer un temps de repos spécifique', 'Select an exercise to give it a specific rest time')}
              </Drawer.Description>

              <div className="bento-surface mb-3 flex items-center gap-2 rounded-full px-3.5 py-2">
                <Search className="h-4 w-4 text-zinc-400" />
                <input
                  type="text"
                  value={exerciseRestSearch}
                  onChange={(e) => setExerciseRestSearch(e.target.value)}
                  placeholder={t('Rechercher un exercice…', 'Search an exercise…')}
                  className="w-full bg-transparent text-sm text-white outline-none"
                />
              </div>

              <div className="no-scrollbar bento-surface flex-1 divide-y divide-white/[0.06] overflow-y-auto rounded-[20px]">
                {filteredForRest.map((ex) => {
                  const existingSec = restMap[ex.id]
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => {
                        setExerciseRestPickerOpen(false)
                        setTimerKeypadTarget({
                          mode: 'exercise',
                          exerciseId: ex.id,
                          title: ex.name,
                          seconds: existingSec ?? settings.defaultRestSeconds,
                        })
                      }}
                      className="flex w-full items-center justify-between px-4 py-3 text-left text-xs text-white active:bg-white/[0.04]"
                    >
                      <span className="truncate font-medium">{ex.name}</span>
                      <span className="shrink-0 text-[11px] text-zinc-400 tabular-nums">
                        {existingSec ? formatRestMMSS(existingSec) : t('+ Définir', '+ Set')}
                      </span>
                    </button>
                  )
                })}
              </div>
            </Drawer.Content>
          </AppDrawerPortal>
        </Drawer.Root>
      </div>
    )
  }

  if (subPage === 'round-off') {
    return (
      <div className="space-y-4">
        {renderSubHeader(t('Arrondi & Disques', 'Rounding & Plates'), t('Paliers de charge, barre et disques', 'Weight steps, bar and plates'))}

        <BentoBox span={2} className="space-y-3 p-4 text-xs">
          <p className="text-[13px] font-semibold text-white">
            {t('Arrondi des charges suggérées', 'Suggested weight rounding')}
          </p>
          <p className="text-zinc-500">
            {t("Appliqué à la rampe d'échauffement et aux calculateurs.", 'Applied to the warm-up ramp and calculators.')}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {ROUND_STEPS.map((step) => {
              const active = settings.weightRoundStepKg === step
              return (
                <button
                  key={step}
                  type="button"
                  onClick={() => updateSettings({ weightRoundStepKg: step })}
                  className={cn(
                    'rounded-2xl border py-2.5 font-semibold tabular-nums transition-colors',
                    active
                      ? 'border-white bg-white text-black'
                      : 'border-white/[0.08] bg-black/45 text-zinc-300',
                  )}
                >
                  {step} kg
                </button>
              )
            })}
          </div>
        </BentoBox>

        <BentoBox span={2} className="space-y-3 p-4 text-xs">
          <p className="text-[13px] font-semibold text-white">
            {t('Barre par défaut (Calculateur & Échauffement)', 'Default bar (Calculator & Warm-up)')}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {BARBELL_OPTIONS.map((b) => {
              const active = settings.defaultBarWeightKg === b.weightKg
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => updateSettings({ defaultBarWeightKg: b.weightKg })}
                  className={cn(
                    'rounded-2xl border px-3 py-2 text-left font-medium transition-colors',
                    active
                      ? 'border-white bg-white text-black'
                      : 'border-white/[0.08] bg-black/45 text-zinc-300',
                  )}
                >
                  {b.label}
                </button>
              )
            })}
          </div>
        </BentoBox>

        <BentoBox span={2} className="space-y-2.5 p-4 text-xs">
          <p className="text-[13px] font-semibold text-white">
            {t('Disques disponibles en salle', 'Plates available at the gym')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {DEFAULT_PLATES_KG.map((plate) => {
              const active = settings.availablePlatesKg.includes(plate)
              return (
                <button
                  key={plate}
                  type="button"
                  onClick={() => togglePlate(plate)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 font-semibold tabular-nums',
                    active
                      ? 'border-white bg-white text-black'
                      : 'border-white/[0.08] bg-black/40 text-zinc-400',
                  )}
                >
                  {plate} kg
                </button>
              )
            })}
          </div>
        </BentoBox>
      </div>
    )
  }

  if (subPage === 'warmup-ramp') {
    const steps =
      settings.warmupRampSteps?.length > 0
        ? settings.warmupRampSteps
        : DEFAULT_WARMUP_RAMP_STEPS

    const updateStep = (
      index: number,
      patch: Partial<{ percent: number; reps: number }>,
    ) => {
      const next = steps.map((s, idx) => {
        if (idx !== index) return s
        return {
          percent: Math.max(
            5,
            Math.min(100, Math.round(patch.percent ?? s.percent)),
          ),
          reps: Math.max(1, Math.min(30, Math.round(patch.reps ?? s.reps))),
        }
      })
      updateSettings({ warmupRampSteps: next })
    }

    const addStep = () => {
      if (steps.length >= 6) return
      const last = steps[steps.length - 1]
      const nextPct = Math.min(95, (last?.percent ?? 45) + 10)
      const nextReps = Math.max(1, (last?.reps ?? 5) - 2)
      updateSettings({
        warmupRampSteps: [...steps, { percent: nextPct, reps: nextReps }],
      })
    }

    const removeStep = (index: number) => {
      if (steps.length <= 1) return
      updateSettings({
        warmupRampSteps: steps.filter((_, idx) => idx !== index),
      })
    }

    const previewRamp = computeWarmupRamp(
      warmupPreviewKg,
      settings.defaultBarWeightKg,
      settings.weightRoundStepKg,
      steps,
    )

    return (
      <div className="space-y-4">
        {renderSubHeader(
          t("Rampe d'échauffement", 'Warm-up ramp'),
          t('Pourcentages du poids de travail', 'Percentages of working weight'),
        )}

        {/* Préréglages rapides */}
        <div className="grid grid-cols-3 gap-2 text-xs">
          {WARMUP_RAMP_PRESETS.map((preset) => {
            const isSame =
              preset.steps.length === steps.length &&
              preset.steps.every(
                (p, i) =>
                  p.percent === steps[i]?.percent && p.reps === steps[i]?.reps,
              )
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => updateSettings({ warmupRampSteps: preset.steps })}
                className={cn(
                  'rounded-full border py-2 font-semibold transition-colors',
                  isSame
                    ? 'border-white bg-white text-black'
                    : 'border-white/[0.08] bg-[#141418] text-zinc-300',
                )}
              >
                {preset.label}
              </button>
            )
          })}
        </div>

        {/* Liste des paliers éditables */}
        <BentoBox span={2} className="divide-y divide-white/[0.06] p-0 text-xs">
          {steps.map((s, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-[11px] font-semibold text-zinc-200 tabular-nums">
                W{idx + 1}
              </span>

              {/* Pourcentage */}
              <div className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-black/45 px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => updateStep(idx, { percent: s.percent - 5 })}
                  aria-label={t(`Diminuer le pourcentage série ${idx + 1}`, `Decrease percentage for set ${idx + 1}`)}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-zinc-400 hover:bg-white/[0.08] hover:text-white"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <div className="flex items-baseline gap-0.5 px-1">
                  <input
                    type="number"
                    min={5}
                    max={100}
                    inputMode="numeric"
                    value={s.percent}
                    onChange={(e) =>
                      updateStep(idx, {
                        percent: parseInt(e.target.value, 10) || 5,
                      })
                    }
                    className="w-9 bg-transparent text-right text-[13px] font-bold text-white tabular-nums outline-none"
                  />
                  <span className="text-[11px] text-zinc-400">%</span>
                </div>
                <button
                  type="button"
                  onClick={() => updateStep(idx, { percent: s.percent + 5 })}
                  aria-label={t(`Augmenter le pourcentage série ${idx + 1}`, `Increase percentage for set ${idx + 1}`)}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-zinc-400 hover:bg-white/[0.08] hover:text-white"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>

              {/* Répétitions */}
              <label className="flex items-baseline gap-1 rounded-full border border-white/[0.08] bg-black/45 px-2.5 py-1.5">
                <input
                  type="number"
                  min={1}
                  max={30}
                  inputMode="numeric"
                  value={s.reps}
                  onChange={(e) =>
                    updateStep(idx, {
                      reps: parseInt(e.target.value, 10) || 1,
                    })
                  }
                  className="w-7 bg-transparent text-right text-[13px] font-bold text-white tabular-nums outline-none"
                />
                <span className="text-[11px] text-zinc-400">reps</span>
              </label>

              {/* Supprimer le palier */}
              <button
                type="button"
                disabled={steps.length <= 1}
                onClick={() => removeStep(idx)}
                aria-label={t(`Supprimer série ${idx + 1}`, `Delete set ${idx + 1}`)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:text-white disabled:opacity-25"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          {steps.length < 6 && (
            <button
              type="button"
              onClick={addStep}
              className="flex w-full items-center justify-center gap-1.5 py-3 text-xs font-semibold text-zinc-200 hover:text-white active:bg-white/[0.03]"
            >
              <Plus className="h-3.5 w-3.5" />
              {t("Ajouter une série d'échauffement", 'Add a warm-up set')}
            </button>
          )}
        </BentoBox>

        {/* Aperçu en direct selon charge de travail */}
        <BentoBox span={2} className="space-y-3 p-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-white">
              {t('Aperçu pour charge de travail', 'Preview for working weight')}
            </span>
            <label className="flex items-baseline gap-1 rounded-full border border-white/[0.08] bg-black/45 px-3 py-1">
              <input
                type="number"
                step="2.5"
                inputMode="decimal"
                value={warmupPreviewKg}
                onChange={(e) =>
                  setWarmupPreviewKg(
                    Math.max(0, parseFloat(e.target.value) || 0),
                  )
                }
                className="w-12 bg-transparent text-right text-[14px] font-bold text-white tabular-nums outline-none"
              />
              <span className="text-[11px] text-zinc-400">kg</span>
            </label>
          </div>

          <div className="divide-y divide-white/[0.05] border-t border-white/[0.06] tabular-nums">
            {previewRamp.map((item) => (
              <div
                key={item.stepNumber}
                className="flex items-center justify-between py-2"
              >
                <span className="text-zinc-400">
                  W{item.stepNumber} · {item.percent} %
                </span>
                <span className="font-semibold text-white">
                  {item.weightKg} kg × {item.reps} reps
                </span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-zinc-500">
            {t(
              `Arrondi à ${settings.weightRoundStepKg} kg · minimum barre ${settings.defaultBarWeightKg} kg sur exercices barre.`,
              `Rounded to ${settings.weightRoundStepKg} kg · bar minimum ${settings.defaultBarWeightKg} kg on barbell exercises.`,
            )}
          </p>
        </BentoBox>

        <button
          type="button"
          onClick={() =>
            updateSettings({ warmupRampSteps: DEFAULT_WARMUP_RAMP_STEPS })
          }
          className="flex w-full items-center justify-center gap-1.5 rounded-full border border-white/[0.08] bg-[#141418] py-2.5 text-xs font-medium text-zinc-300 active:scale-[0.99]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('Réinitialiser la rampe par défaut', 'Reset default ramp')}
        </button>
      </div>
    )
  }

  if (subPage === 'overload') {
    return (
      <div className="space-y-4">
        {renderSubHeader(t('Surcharge progressive', 'Progressive overload'), t('Règles par défaut des séances', 'Default workout rules'))}

        <BentoBox span={2} className="space-y-3.5 p-4 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[14px] font-semibold text-white">
                {t('Activer les suggestions', 'Enable suggestions')}
              </p>
              <p className="text-zinc-500">
                {t('Personnalisable par exercice sur chaque modèle', 'Customizable per exercise on each template')}
              </p>
            </div>
            <ToggleSwitch
              checked={settings.defaultOverload.enabled}
              ariaLabel={t('Activer surcharge progressive', 'Enable progressive overload')}
              onChange={(checked) =>
                updateSettings({
                  defaultOverload: {
                    ...settings.defaultOverload,
                    enabled: checked,
                  },
                })
              }
            />
          </div>

          <SegmentedControl
            layoutId="settings-overload-mode"
            value={settings.defaultOverload.mode}
            onChange={(mode) =>
              updateSettings({
                defaultOverload: { ...settings.defaultOverload, mode },
              })
            }
            options={[
              { value: 'weight', label: t('Monter la charge (+kg)', 'Increase weight (+kg)') },
              { value: 'reps', label: t('Monter les reps (+reps)', 'Increase reps (+reps)') },
            ]}
          />

          <div className="grid grid-cols-2 gap-2">
            {settings.defaultOverload.mode === 'weight' ? (
              <label className="flex items-center justify-between rounded-2xl bg-black/40 px-3 py-2.5">
                <span className="text-zinc-400">{t('Incrément (kg)', 'Increment (kg)')}</span>
                <input
                  type="number"
                  step="0.5"
                  value={settings.defaultOverload.weightStepKg}
                  onChange={(e) =>
                    updateSettings({
                      defaultOverload: {
                        ...settings.defaultOverload,
                        weightStepKg: parseFloat(e.target.value) || 2.5,
                      },
                    })
                  }
                  className="w-14 bg-transparent text-right font-bold text-white outline-none"
                />
              </label>
            ) : (
              <label className="flex items-center justify-between rounded-2xl bg-black/40 px-3 py-2.5">
                <span className="text-zinc-400">{t('Incrément (reps)', 'Increment (reps)')}</span>
                <input
                  type="number"
                  value={settings.defaultOverload.repStep}
                  onChange={(e) =>
                    updateSettings({
                      defaultOverload: {
                        ...settings.defaultOverload,
                        repStep: Math.max(1, parseInt(e.target.value, 10) || 1),
                      },
                    })
                  }
                  className="w-14 bg-transparent text-right font-bold text-white outline-none"
                />
              </label>
            )}
            <label className="flex items-center justify-between rounded-2xl bg-black/40 px-3 py-2.5">
              <span className="text-zinc-400">{t('Reps cibles', 'Target reps')}</span>
              <input
                type="number"
                value={settings.defaultOverload.targetReps}
                onChange={(e) =>
                  updateSettings({
                    defaultOverload: {
                      ...settings.defaultOverload,
                      targetReps: parseInt(e.target.value, 10) || 10,
                    },
                  })
                }
                className="w-14 bg-transparent text-right font-bold text-white outline-none"
              />
            </label>
          </div>
        </BentoBox>
      </div>
    )
  }

  if (subPage === 'muscle-map') {
    return (
      <div className="space-y-4">
        {renderSubHeader(t('Carte musculaire', 'Muscle map'), t('Calcul du volume et muscles secondaires', 'Volume calculation and secondary muscles'))}

        <BentoBox span={2} className="space-y-3 p-4 text-xs">
          <p className="text-[14px] font-semibold text-white">
            {t('Poids des muscles secondaires', 'Secondary muscle weight')}
          </p>
          <p className="text-zinc-400">
            {t('Définit comment les muscles synergistes (ex : triceps au développé couché) comptent dans la carte musculaire et les séries par semaine.', 'Defines how synergist muscles (e.g. triceps on bench press) count in the muscle map and weekly sets.')}
          </p>

          <div className="grid grid-cols-3 gap-2 pt-1">
            {(
              [
                { value: 0.5, label: t('50 % (Recommandé)', '50 % (Recommended)') },
                { value: 1, label: t('100 % (Complet)', '100 % (Full)') },
                { value: 0, label: t('0 % (Ignorer)', '0 % (Ignore)') },
              ] as const
            ).map((opt) => {
              const active = settings.secondaryMuscleWeight === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    updateSettings({ secondaryMuscleWeight: opt.value })
                  }
                  className={cn(
                    'rounded-2xl border px-2 py-2.5 text-center font-semibold transition-colors',
                    active
                      ? 'border-white bg-white text-black'
                      : 'border-white/[0.08] bg-black/45 text-zinc-300',
                  )}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </BentoBox>
      </div>
    )
  }

  if (subPage === 'colors') {
    return (
      <div className="space-y-4">
        {renderSubHeader(t('Couleurs des workouts', 'Workout colors'), t('Étiquettes visuelles libres', 'Free visual labels'))}

        <BentoBox span={2} className="space-y-3 p-4 text-xs">
          <p className="text-zinc-400">
            {t("Les couleurs servent uniquement à organiser visuellement tes modèles et ton journal — elles ne sont liées à aucun type d'exercice. Tu peux nommer librement chaque couleur ou laisser son nom d'origine.", 'Colors are only used to visually organize your templates and log — they are not tied to any exercise type. You can name each color freely or keep its original name.')}
          </p>

          <div className="grid grid-cols-2 gap-2">
            {WORKOUT_COLORS.map((c) => (
              <label
                key={c.id}
                className="flex items-center gap-2 rounded-2xl bg-black/45 px-3 py-2.5"
              >
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-full"
                  style={{ backgroundColor: c.hex }}
                />
                <input
                  type="text"
                  value={settings.colorTags[c.id] ?? ''}
                  placeholder={c.label}
                  onChange={(e) =>
                    updateSettings({
                      colorTags: {
                        ...settings.colorTags,
                        [c.id]: e.target.value,
                      },
                    })
                  }
                  className="w-full bg-transparent text-white placeholder:text-zinc-500 outline-none"
                />
              </label>
            ))}
          </div>

          <button
            type="button"
            onClick={() => updateSettings({ colorTags: {} })}
            className="flex w-full items-center justify-center gap-1.5 rounded-full border border-white/[0.08] bg-black/40 py-2.5 font-medium text-zinc-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t('Revenir aux noms de couleurs simples', 'Revert to simple color names')}
          </button>
        </BentoBox>
      </div>
    )
  }

  const secondaryMuscleLabel =
    settings.secondaryMuscleWeight === 1
      ? '100 %'
      : settings.secondaryMuscleWeight === 0
        ? '0 %'
        : '50 %'

  return (
    <div className="space-y-5 pb-4">
      <header className="flex items-center gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={t('Retour', 'Back')}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-[#16161a] text-white active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-[22px] font-bold tracking-tight text-white">
          {t('Paramètres', 'Settings')}
        </h1>
      </header>

      {/* Section Général (Mon compte) */}
      <section className="space-y-2">
        <h2 className="px-1 text-[13px] font-semibold text-zinc-400">
          {t('Général', 'General')}
        </h2>
        <BentoBox span={2} className="divide-y divide-white/[0.06] p-0">
          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <Globe className="h-[18px] w-[18px] text-zinc-300" />
              <p className="text-[14px] font-medium text-white">
                {t('Langue', 'Language')}
              </p>
            </div>
            <SegmentedControl
              layoutId="settings-language"
              className="w-36"
              value={lang}
              onChange={(val) => updateSettings({ language: val })}
              options={[
                { value: 'fr', label: 'FR' },
                { value: 'en', label: 'EN' },
              ]}
            />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <Calendar className="h-[18px] w-[18px] text-zinc-300" />
              <p className="text-[14px] font-medium text-white">
                {t('Début de semaine', 'Week starts on')}
              </p>
            </div>
            <SegmentedControl
              layoutId="settings-week-start"
              className="w-36"
              value={settings.weekStartsOn}
              onChange={(val) => updateSettings({ weekStartsOn: val })}
              options={[
                { value: 'monday', label: t('Lun', 'Mon') },
                { value: 'sunday', label: t('Dim', 'Sun') },
              ]}
            />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <Target className="h-[18px] w-[18px] text-zinc-300" />
              <div>
                <p className="text-[14px] font-medium text-white">
                  {t('Objectif hebdo', 'Weekly goal')}
                </p>
                <p className="text-[11px] text-zinc-500">
                  {t('Séances par semaine', 'Workouts per week')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-black/40 p-1">
              <button
                type="button"
                aria-label={t('Diminuer l’objectif', 'Decrease goal')}
                disabled={(settings.weeklyWorkoutGoal ?? 4) <= 1}
                onClick={() =>
                  updateSettings({
                    weeklyWorkoutGoal: Math.max(1, (settings.weeklyWorkoutGoal ?? 4) - 1),
                  })
                }
                className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 active:bg-white/10 disabled:opacity-30"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-6 text-center text-[14px] font-semibold text-white tabular-nums">
                {settings.weeklyWorkoutGoal ?? 4}
              </span>
              <button
                type="button"
                aria-label={t('Augmenter l’objectif', 'Increase goal')}
                disabled={(settings.weeklyWorkoutGoal ?? 4) >= 14}
                onClick={() =>
                  updateSettings({
                    weeklyWorkoutGoal: Math.min(14, (settings.weeklyWorkoutGoal ?? 4) + 1),
                  })
                }
                className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 active:bg-white/10 disabled:opacity-30"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <Gauge className="h-[18px] w-[18px] text-zinc-300" />
              <p className="text-[14px] font-medium text-white">
                {t('Formule 1RM', '1RM Formula')}
              </p>
            </div>
            <SegmentedControl
              layoutId="settings-1rm-formula"
              className="w-36"
              value={settings.oneRmFormula}
              onChange={(val) => updateSettings({ oneRmFormula: val })}
              options={[
                { value: 'epley', label: 'Epley' },
                { value: 'brzycki', label: 'Brzycki' },
              ]}
            />
          </div>

          <button
            type="button"
            onClick={() => setSubPage('colors')}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors active:bg-white/[0.03]"
          >
            <div className="flex items-center gap-3">
              <Palette className="h-[18px] w-[18px] text-zinc-300" />
              <p className="text-[14px] font-medium text-white">
                {t('Couleurs des workouts', 'Workout colors')}
              </p>
            </div>
            <ChevronRight className="h-4 w-4 text-zinc-600" />
          </button>
        </BentoBox>
      </section>

      {/* Section Paramètres d'entraînement */}
      <section className="space-y-2">
        <h2 className="px-1 text-[13px] font-semibold text-zinc-400">
          {t('Entraînement', 'Workout Settings')}
        </h2>
        <BentoBox span={2} className="divide-y divide-white/[0.06] p-0">
          <button
            type="button"
            onClick={() => setSubPage('muscle-map')}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors active:bg-white/[0.03]"
          >
            <div className="flex items-center gap-3">
              <UserCheck className="h-[18px] w-[18px] text-zinc-300" />
              <p className="text-[14px] font-medium text-white">
                {t('Carte musculaire', 'Muscle map')}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-zinc-500 tabular-nums">
                {secondaryMuscleLabel}
              </span>
              <ChevronRight className="h-4 w-4 text-zinc-600" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSubPage('timer')}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors active:bg-white/[0.03]"
          >
            <div className="flex items-center gap-3">
              <Timer className="h-[18px] w-[18px] text-zinc-300" />
              <p className="text-[14px] font-medium text-white">
                {t('Chronomètre', 'Timer')}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-zinc-500 tabular-nums">
                {settings.restTimerEnabled === false
                  ? 'Off'
                  : formatRestMMSS(settings.defaultRestSeconds)}
              </span>
              <ChevronRight className="h-4 w-4 text-zinc-600" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSubPage('round-off')}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors active:bg-white/[0.03]"
          >
            <div className="flex items-center gap-3">
              <SlidersHorizontal className="h-[18px] w-[18px] text-zinc-300" />
              <p className="text-[14px] font-medium text-white">
                {t('Arrondi & Disques', 'Round off & Plates')}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-zinc-500 tabular-nums">
                {settings.weightRoundStepKg} kg
              </span>
              <ChevronRight className="h-4 w-4 text-zinc-600" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSubPage('warmup-ramp')}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors active:bg-white/[0.03]"
          >
            <div className="flex items-center gap-3">
              <Flame className="h-[18px] w-[18px] text-zinc-300" />
              <p className="text-[14px] font-medium text-white">
                {t("Rampe d'échauffement", 'Warm-up ramp')}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-zinc-500 tabular-nums">
                {(settings.warmupRampSteps?.length > 0
                  ? settings.warmupRampSteps
                  : DEFAULT_WARMUP_RAMP_STEPS
                )
                  .map((s) => s.percent)
                  .join('·')}
                %
              </span>
              <ChevronRight className="h-4 w-4 text-zinc-600" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSubPage('overload')}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors active:bg-white/[0.03]"
          >
            <div className="flex items-center gap-3">
              <TrendingUp className="h-[18px] w-[18px] text-zinc-300" />
              <p className="text-[14px] font-medium text-white">
                {t('Surcharge progressive', 'Progressive overload')}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-zinc-500 tabular-nums">
                {settings.defaultOverload.enabled
                  ? settings.defaultOverload.mode === 'weight'
                    ? `+${settings.defaultOverload.weightStepKg} kg`
                    : `+${settings.defaultOverload.repStep} rep`
                  : 'Off'}
              </span>
              <ChevronRight className="h-4 w-4 text-zinc-600" />
            </div>
          </button>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <BarChart3 className="h-[18px] w-[18px] text-zinc-300" />
              <p className="text-[14px] font-medium text-white">
                {t('Résumé par exercice', 'Exercise block summary')}
              </p>
            </div>
            <ToggleSwitch
              checked={settings.showExerciseSummaryInWorkout}
              ariaLabel={t("Afficher le résumé par bloc d'exercice", 'Show summary per exercise block')}
              onChange={(checked) =>
                updateSettings({ showExerciseSummaryInWorkout: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <Disc className="h-[18px] w-[18px] text-zinc-300" />
              <p className="text-[14px] font-medium text-white">
                {t('Calculateur de disques', 'Plate calculator')}
              </p>
            </div>
            <ToggleSwitch
              checked={settings.showPlateCalculatorOnSets}
              ariaLabel={t('Afficher le calculateur de disques sur les séries', 'Show plate calculator on sets')}
              onChange={(checked) =>
                updateSettings({ showPlateCalculatorOnSets: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <Sparkles className="h-[18px] w-[18px] text-zinc-300" />
              <p className="text-[14px] font-medium text-white">
                {t('Afficher le RIR en en-tête', 'Show RIR in exercise header')}
              </p>
            </div>
            <ToggleSwitch
              checked={settings.showRirInExerciseHeader}
              ariaLabel={t("Afficher le RIR en en-tête d'exercice", 'Show RIR in exercise header')}
              onChange={(checked) =>
                updateSettings({ showRirInExerciseHeader: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <Flame className="h-[18px] w-[18px] text-zinc-300" />
              <p className="text-[14px] font-medium text-white">
                {t('Afficher le calcul des calories', 'Show calorie calculation')}
              </p>
            </div>
            <ToggleSwitch
              checked={settings.showCaloriesCalculation}
              ariaLabel={t('Afficher le calcul des calories', 'Show calorie calculation')}
              onChange={(checked) =>
                updateSettings({ showCaloriesCalculation: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <Smartphone className="h-[18px] w-[18px] text-zinc-300" />
              <p className="text-[14px] font-medium text-white">
                {t("Garder l'écran allumé en séance", 'Keep screen awake')}
              </p>
            </div>
            <ToggleSwitch
              checked={settings.keepScreenAwake}
              ariaLabel={t("Ne pas verrouiller l'écran pendant la séance", 'Keep screen awake during workout')}
              onChange={(checked) =>
                updateSettings({ keepScreenAwake: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <Clock className="h-[18px] w-[18px] text-zinc-300" />
              <p className="text-[14px] font-medium text-white">
                {t('Heure de fin estimée en séance', 'Estimated finish time')}
              </p>
            </div>
            <ToggleSwitch
              checked={settings.showEstimatedFinishTime}
              ariaLabel={t("Afficher l'heure de fin estimée", 'Show estimated finish time')}
              onChange={(checked) =>
                updateSettings({ showEstimatedFinishTime: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <Maximize2 className="h-[18px] w-[18px] text-zinc-300" />
              <p className="text-[14px] font-medium text-white">
                {t('Chrono XL (barre agrandie)', 'XL timer')}
              </p>
            </div>
            <ToggleSwitch
              checked={settings.largeActiveWorkoutBar}
              ariaLabel={t('Agrandir le compteur et la barre de séance active', 'Enlarge the counter and active workout bar')}
              onChange={(checked) =>
                updateSettings({ largeActiveWorkoutBar: checked })
              }
            />
          </div>
        </BentoBox>
      </section>

      {/* Section Outils & Données */}
      <section className="space-y-2">
        <h2 className="px-1 text-[13px] font-semibold text-zinc-400">
          {t('Outils & Données', 'Tools & Data')}
        </h2>
        <BentoBox span={2} className="divide-y divide-white/[0.06] p-0">
          {onOpenCalculators && (
            <button
              type="button"
              onClick={onOpenCalculators}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors active:bg-white/[0.03]"
            >
              <div className="flex items-center gap-3">
                <Calculator className="h-[18px] w-[18px] text-zinc-300" />
                <span className="text-[14px] font-medium text-white">
                  {t('Calculateurs', 'Calculators')}
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-zinc-600" />
            </button>
          )}

          <div className="space-y-3 p-4 text-xs">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] py-3 font-semibold text-white active:scale-[0.98]"
            >
              <Upload className="h-4 w-4 text-zinc-200" />
              {t('Importer un export CSV StrengthLog', 'Import a StrengthLog CSV export')}
            </button>

            {importPreview && (
              <div className="space-y-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                <p className="font-semibold text-white">
                  {t('Prêt à importer :', 'Ready to import:')} {importPreview.workoutsCount}{' '}
                  {t('séances', 'workouts')} ({importPreview.setsCount} {t('séries', 'sets')})
                  {importPreview.newExercisesCount > 0
                    ? t(
                        ` + ${importPreview.newExercisesCount} nouveaux exercices`,
                        ` + ${importPreview.newExercisesCount} new exercises`,
                      )
                    : ''}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setImportPreview(null)}
                    className="rounded-full bg-white/10 py-2 font-medium text-white"
                  >
                    {t('Annuler', 'Cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={confirmCsvImport}
                    className="rounded-full bg-emerald-400 py-2 font-bold text-black"
                  >
                    {t("Confirmer l'import", 'Confirm import')}
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerFileDownload(
                    `sdf-lift-export-${new Date().toISOString().slice(0, 10)}.csv`,
                    exportLogsToCsv(logs),
                    'text/csv;charset=utf-8;',
                  )
                  toast.success(t('Export CSV téléchargé', 'CSV export downloaded'))
                }}
                className="flex items-center justify-center gap-1.5 rounded-full border border-white/[0.08] bg-black/45 py-2.5 font-medium text-zinc-200"
              >
                <Download className="h-3.5 w-3.5" />
                {t('Exporter CSV', 'Export CSV')}
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerFileDownload(
                    `sdf-lift-backup-${new Date().toISOString().slice(0, 10)}.json`,
                    JSON.stringify(
                      { templates, logs, customExercises, settings },
                      null,
                      2,
                    ),
                    'application/json',
                  )
                  toast.success(t('Sauvegarde JSON téléchargée', 'JSON backup downloaded'))
                }}
                className="flex items-center justify-center gap-1.5 rounded-full border border-white/[0.08] bg-black/45 py-2.5 font-medium text-zinc-200"
              >
                <Download className="h-3.5 w-3.5" />
                Backup JSON
              </button>
            </div>
          </div>
        </BentoBox>
      </section>
    </div>
  )
}
