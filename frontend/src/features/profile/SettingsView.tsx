import {
  isRestNotificationSupported,
  requestRestNotificationPermission,
} from '@/lib/restTimerNotification'
import { useMemo, useRef, useState } from 'react'
import {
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
  Paintbrush,
  Palette,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Target,
  Timer,
  Trophy,
  TrendingUp,
  Upload,
  UserCheck,
  Volume2,
  X,
  Vibrate,
  CircleCheck,
  Flag,
  MousePointerClick,
  LayoutGrid,
  ToggleRight,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import {
  HAPTIC_DURATION,
  HAPTIC_STRENGTH,
  hapticDurationOf,
  hapticStrengthOf,
  isHapticCategoryOn,
  previewHaptic,
  type HapticCategory,
} from '@/lib/haptics'
import { Slider } from '@/components/ui/Slider'
import { toast } from 'sonner'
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
  IMPORTED_WORKOUT_ID_PREFIX,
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
import { usePageMotionKey } from '@/lib/pageMotion'
import { useI18n } from '@/lib/i18n'
import { livePrDisplay } from '@/lib/livePr'
import { cn } from '@/lib/utils'
import { toDateKey } from '@/lib/weekCalendar'
import { useAppData } from '@/store/AppDataContext'
import { Sheet, SheetHeader } from '@/components/ui/Sheet'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { ColorSwatch } from '@/components/ui/ColorSwatchPicker'
import { ListRow } from '@/components/ui/ListRow'
import { ThemeSettingsPanel } from '@/features/profile/ThemeSettingsPanel'
import { SettingRow, SwitchRow } from '@/components/ui/SettingRow'
import { SearchField } from '@/components/ui/SearchField'
import { Chip } from '@/components/ui/Chip'
import { SectionTitle } from '@/components/ui/SectionTitle'
import { AppUpdateSection } from '@/features/profile/AppUpdateSection'
import { AppIconHero, AppIconPicker } from '@/components/ui/AppIconPicker'
import { AppLogo } from '@/components/brand/AppLogo'
import { applyAppIcon, getAppIconVariant } from '@/lib/appIcon'
import { NumberInput } from '@/components/ui/NumberInput'

export type SettingsSubPage =
  | 'root'
  | 'muscle-map'
  | 'timer'
  | 'round-off'
  | 'warmup-ramp'
  | 'overload'
  | 'colors'
  | 'theme'
  | 'app-icon'
  | 'haptics'

const HAPTIC_CATEGORY_ROWS: Array<{
  category: HapticCategory
  icon: LucideIcon
  fr: string
  en: string
  descFr: string
  descEn: string
}> = [
  {
    category: 'setCheck',
    icon: CircleCheck,
    fr: 'Validation d’une série',
    en: 'Checking a set',
    descFr: 'Cocher ou décocher une série en séance',
    descEn: 'Checking or unchecking a set in a workout',
  },
  {
    category: 'workoutFinish',
    icon: Flag,
    fr: 'Fin de séance',
    en: 'Finishing a workout',
    descFr: 'Bouton Terminer et enregistrement',
    descEn: 'Finish button and saving',
  },
  {
    category: 'buttons',
    icon: MousePointerClick,
    fr: 'Boutons',
    en: 'Buttons',
    descFr: 'Appuis sur les boutons, menus et listes',
    descEn: 'Taps on buttons, menus and lists',
  },
  {
    category: 'navigation',
    icon: LayoutGrid,
    fr: 'Navigation & choix',
    en: 'Navigation & choices',
    descFr: 'Onglets, puces, sélecteurs',
    descEn: 'Tabs, chips, selectors',
  },
  {
    category: 'toggles',
    icon: ToggleRight,
    fr: 'Interrupteurs',
    en: 'Switches',
    descFr: 'Activer ou désactiver une option',
    descEn: 'Turning an option on or off',
  },
  {
    category: 'destructive',
    icon: Trash2,
    fr: 'Actions destructives',
    en: 'Destructive actions',
    descFr: 'Suppressions, abandon de séance',
    descEn: 'Deleting, discarding a workout',
  },
]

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
  usePageMotionKey(subPage)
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
  /** Workouts from an earlier CSV import, offered for replacement. */
  const previousImportCount = useMemo(
    () => logs.filter((l) => l.id.startsWith(IMPORTED_WORKOUT_ID_PREFIX)).length,
    [logs],
  )
  const [replacePreviousImports, setReplacePreviousImports] = useState(true)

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
    importWorkoutsData(parsed.workouts, parsed.newCustomExercises, {
      repairedCustomExercises: parsed.repairedCustomExercises,
      replacePreviousImports: previousImportCount > 0 && replacePreviousImports,
    })
    toast.success(
      t(
        `${parsed.workouts.length} séances et ${parsed.setsCount} séries importées`,
        `${parsed.workouts.length} workouts and ${parsed.setsCount} sets imported`,
      ),
    )
    setImportPreview(null)
  }

  const renderSubHeader = (title: string, subtitle: string) => (
    <PageHeader
      title={title}
      subtitle={subtitle}
      onBack={() => setSubPage('root')}
      backLabel={t('Retour aux paramètres', 'Back to settings')}
    />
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
          <SwitchRow
            label={t('Activer le chronomètre de repos', 'Enable rest timer')}
            checked={settings.restTimerEnabled ?? true}
            ariaLabel={t('Activer le chronomètre de repos', 'Enable rest timer')}
            onChange={(checked) =>
              updateSettings({ restTimerEnabled: checked })
            }
          />
        </BentoBox>

        {/* Paramètres principaux du chronomètre */}
        <BentoBox span={2} className="m3-list p-0 text-body-small">
          <button
            type="button"
            onClick={() =>
              setTimerKeypadTarget({
                mode: 'default',
                seconds: settings.defaultRestSeconds,
              })
            }
            className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors active:bg-on-surface/[0.03]"
          >
            <div>
              <p className="text-body-medium font-medium text-on-surface">{t('Repos', 'Rest')}</p>
              <p className="text-outline">
                {t('Durée souhaitée entre chaque série', 'Desired time between sets')}
              </p>
            </div>
            <span className="text-body-large font-bold text-on-surface tabular-nums">
              {formatRestMMSS(settings.defaultRestSeconds)}
            </span>
          </button>

          <SwitchRow
            label={t('Démarrage automatique', 'Auto-start')}
            description={t("Lance le chrono dès qu'une série est cochée", 'Starts the timer as soon as a set is checked')}
            checked={settings.autoStartRestOnCheck}
            ariaLabel={t('Démarrage automatique du chrono', 'Auto-start timer')}
            onChange={(checked) =>
              updateSettings({ autoStartRestOnCheck: checked })
            }
          />

          <SwitchRow
            label={t('Compte croissant', 'Count up')}
            description={t("Compte en montant jusqu'à l'arrêt ou au cochage suivant", 'Counts up until stopped or the next check')}
            checked={Boolean(settings.restTimerCountUp)}
            ariaLabel={t('Compte croissant', 'Count up')}
            onChange={(checked) =>
              updateSettings({ restTimerCountUp: checked })
            }
          />

          <SwitchRow
            label={t('Afficher la barre de progression', 'Show progress bar')}
            description={t('Remplissage visuel au fil du décompte', 'Visual fill as the countdown runs')}
            checked={settings.restTimerShowProgress ?? true}
            ariaLabel={t('Afficher la barre de progression', 'Show progress bar')}
            onChange={(checked) =>
              updateSettings({ restTimerShowProgress: checked })
            }
          />

          <SwitchRow
            label={t('Chrono XL', 'Large timer')}
            description={t("Format agrandi en séance et sur l'accueil", 'Larger format in workout and on home')}
            checked={settings.largeActiveWorkoutBar}
            ariaLabel={t('Agrandir le compteur et la barre de séance active', 'Enlarge the counter and active workout bar')}
            onChange={(checked) =>
              updateSettings({ largeActiveWorkoutBar: checked })
            }
          />

          <div>
            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
              <button
                type="button"
                aria-expanded={soundPickerOpen}
                onClick={() => setSoundPickerOpen((v) => !v)}
                className="flex-1 text-left"
              >
                <p className="text-body-medium font-medium text-on-surface">
                  {t('Son de notification', 'Notification sound')}
                </p>
                <p className="text-outline">{currentSoundLabel}</p>
              </button>
              <div className="flex items-center gap-1">
                {currentSound !== 'silent' && (
                  <IconButton
                    size="sm"
                    icon={Volume2}
                    label={t('Tester le son', 'Test sound')}
                    onClick={() => playRestTimerBeep(currentSound)}
                  />
                )}
                <button
                  type="button"
                  aria-expanded={soundPickerOpen}
                  onClick={() => setSoundPickerOpen((v) => !v)}
                  aria-label={t('Choisir le son de notification', 'Choose notification sound')}
                  className="state-layer -mr-2 flex h-10 w-10 items-center justify-center rounded-full text-outline"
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
              <div className="grid grid-cols-2 gap-1.5 border-t border-outline-variant/50 bg-surface-container-lowest/30 px-4 py-3">
                {REST_NOTIFICATION_SOUNDS.map((opt) => {
                  const active = currentSound === opt.id
                  return (
                    <Chip
                      selected={active}
                      className="font-semibold"
                      key={opt.id}
                      onClick={() => {
                        updateSettings({ restNotificationSound: opt.id })
                        if (opt.id !== 'silent') playRestTimerBeep(opt.id)
                      }}
                    >
                      {opt.label}
                    </Chip>
                  )
                })}
              </div>
            )}
          </div>

          <SwitchRow
            label={t('Vibration', 'Vibration')}
            description={t('Signal haptique fin de repos', 'Haptic signal at end of rest')}
            checked={settings.restVibrationEnabled}
            ariaLabel={t('Vibration fin de repos', 'End-of-rest vibration')}
            onChange={(checked) =>
              updateSettings({ restVibrationEnabled: checked })
            }
          />

          {isRestNotificationSupported() && (
            <SwitchRow
              label={t('Minuteur dans les notifications', 'Timer in notifications')}
              description={t(
                'Repos restant et prochaine série visibles hors de l’app, même écran verrouillé : +30 s, Passer, Valider la série',
                'Remaining rest and next set shown outside the app, even on the lock screen: +30 s, Skip, Log set',
              )}
              checked={settings.restTimerNotificationEnabled ?? true}
              ariaLabel={t('Minuteur dans les notifications', 'Timer in notifications')}
              onChange={async (checked) => {
                if (checked && !(await requestRestNotificationPermission())) {
                  toast.error(
                    t(
                      'Autorise les notifications de Motion dans les réglages Android',
                      'Allow Motion notifications in the Android settings',
                    ),
                  )
                  return
                }
                updateSettings({ restTimerNotificationEnabled: checked })
              }}
            />
          )}

          <SwitchRow
            label={t('Records des amis', 'Friends’ records')}
            description={t(
              isRestNotificationSupported()
                ? 'Notification quand un ami bat un record (compte connecté, même app fermée)'
                : 'Message dans l’app quand un ami bat un record (compte connecté)',
              isRestNotificationSupported()
                ? 'Notification when a friend sets a record (signed in, even with the app closed)'
                : 'Message in the app when a friend sets a record (signed in)',
            )}
            checked={settings.friendPrNotificationsEnabled ?? true}
            ariaLabel={t('Records des amis', 'Friends’ records')}
            onChange={async (checked) => {
              if (checked && isRestNotificationSupported() && !(await requestRestNotificationPermission())) {
                toast.error(
                  t(
                    'Autorise les notifications de Motion dans les réglages Android',
                    'Allow Motion notifications in the Android settings',
                  ),
                )
                return
              }
              updateSettings({ friendPrNotificationsEnabled: checked })
            }}
          />

          <div className="px-4 py-3 text-label-small leading-relaxed text-outline">
            {t('En mode silencieux sur téléphone, les alertes sonores du navigateur peuvent être coupées.', 'In silent mode on phones, browser sound alerts may be muted.')}
          </div>
        </BentoBox>

        {/* Temps de repos par exercice (Resting time for different exercises) */}
        <BentoBox span={2} className="m3-list p-0 text-body-small">
          <div className="px-4 py-3.5">
            <p className="text-body-medium font-medium text-on-surface">
              {t('Temps de repos par exercice', 'Rest time per exercise')}
            </p>
            <p className="mt-0.5 text-outline">
              {t('Durée dédiée appliquée automatiquement en séance.', 'Dedicated duration applied automatically during workouts.')}
            </p>
          </div>

          {exerciseRestEntries.map((item) => (
            <div
              key={item.exerciseId}
              className="flex items-center justify-between gap-2 px-4 py-3"
            >
              <span className="truncate text-body-medium font-medium text-on-surface">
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
                  className="rounded-full border border-outline-variant/50 bg-surface-container-lowest/45 px-2.5 py-1 text-body-small font-bold text-on-surface tabular-nums"
                >
                  {formatRestMMSS(item.seconds)}
                </button>
                <IconButton
                  variant="standard"
                  size="sm"
                  icon={X}
                  label={t(`Supprimer le repos pour ${item.name}`, `Remove rest time for ${item.name}`)}
                  onClick={() => removeExerciseRest(item.exerciseId)}
                />
              </div>
            </div>
          ))}
        </BentoBox>

        <Button
          variant="tonal"
          size="md"
          fullWidth
          onClick={() => {
            setExerciseRestSearch('')
            setExerciseRestPickerOpen(true)
          }}
        >
          <Plus className="h-4 w-4" />
          {t('Ajouter un exercice', 'Add an exercise')}
        </Button>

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
        <Sheet
          open={exerciseRestPickerOpen}
          onOpenChange={setExerciseRestPickerOpen}
          maxHeight="min(80dvh,calc(100% - 3.25rem))"
        >
          <SheetHeader
            title={t('Choisir un exercice', 'Choose an exercise')}
            description={t('Sélectionner un exercice pour lui attribuer un temps de repos spécifique', 'Select an exercise to give it a specific rest time')}
          />

          <SearchField
            value={exerciseRestSearch}
            onChange={setExerciseRestSearch}
            placeholder={t('Rechercher un exercice…', 'Search an exercise…')}
            className="mb-3"
          />

          <div className="no-scrollbar m3-list flex-1 overflow-y-auto rounded-[24px]">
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
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-body-small text-on-surface active:bg-on-surface/[0.04]"
                >
                  <span className="truncate font-medium">{ex.name}</span>
                  <span className="shrink-0 text-label-small text-on-surface-variant tabular-nums">
                    {existingSec ? formatRestMMSS(existingSec) : t('+ Définir', '+ Set')}
                  </span>
                </button>
              )
            })}
          </div>
        </Sheet>
      </div>
    )
  }

  if (subPage === 'round-off') {
    return (
      <div className="space-y-4">
        {renderSubHeader(t('Arrondi & Disques', 'Rounding & Plates'), t('Paliers de charge, barre et disques', 'Weight steps, bar and plates'))}

        <BentoBox span={2} className="space-y-3 p-4 text-body-small">
          <p className="text-body-medium font-semibold text-on-surface">
            {t('Arrondi des charges suggérées', 'Suggested weight rounding')}
          </p>
          <p className="text-outline">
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
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-outline-variant/50 bg-surface-container-lowest/45 text-on-surface-variant',
                  )}
                >
                  {step} kg
                </button>
              )
            })}
          </div>
        </BentoBox>

        <BentoBox span={2} className="space-y-3 p-4 text-body-small">
          <p className="text-body-medium font-semibold text-on-surface">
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
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-outline-variant/50 bg-surface-container-lowest/45 text-on-surface-variant',
                  )}
                >
                  {b.label}
                </button>
              )
            })}
          </div>
        </BentoBox>

        <BentoBox span={2} className="space-y-2.5 p-4 text-body-small">
          <p className="text-body-medium font-semibold text-on-surface">
            {t('Disques disponibles en salle', 'Plates available at the gym')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {DEFAULT_PLATES_KG.map((plate) => {
              const active = settings.availablePlatesKg.includes(plate)
              return (
                <Chip
                  selected={active}
                  className="font-semibold tabular-nums"
                  key={plate}
                  onClick={() => togglePlate(plate)}
                >
                  {plate} kg
                </Chip>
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
        <div className="grid grid-cols-3 gap-2 text-body-small">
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
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-outline-variant/50 bg-surface-container text-on-surface-variant',
                )}
              >
                {preset.label}
              </button>
            )
          })}
        </div>

        {/* Liste des paliers éditables */}
        <BentoBox span={2} className="m3-list p-0 text-body-small">
          {steps.map((s, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-on-surface/[0.05] text-label-small font-semibold text-on-surface tabular-nums">
                {t('É', 'W')}{idx + 1}
              </span>

              {/* Pourcentage */}
              <div className="flex items-center gap-1 rounded-full border border-outline-variant/50 bg-surface-container-lowest/45 px-1 py-0.5">
                <IconButton
                  variant="standard"
                  size="sm"
                  icon={Minus}
                  label={t(`Diminuer le pourcentage série ${idx + 1}`, `Decrease percentage for set ${idx + 1}`)}
                  onClick={() => updateStep(idx, { percent: s.percent - 5 })}
                />
                <div className="flex items-baseline gap-0.5 px-1">
                  <NumberInput
                    integer
                    emptyValue={5}
                    min={5}
                    max={100}
                    value={s.percent}
                    aria-label={t(`Pourcentage série ${idx + 1}`, `Percentage for set ${idx + 1}`)}
                    onValueChange={(v) =>
                      updateStep(idx, {
                        percent: v,
                      })
                    }
                    className="w-9 bg-transparent text-right text-body-medium font-bold text-on-surface tabular-nums outline-none"
                  />
                  <span className="text-label-small text-on-surface-variant">%</span>
                </div>
                <IconButton
                  variant="standard"
                  size="sm"
                  icon={Plus}
                  label={t(`Augmenter le pourcentage série ${idx + 1}`, `Increase percentage for set ${idx + 1}`)}
                  onClick={() => updateStep(idx, { percent: s.percent + 5 })}
                />
              </div>

              {/* Répétitions */}
              <label className="flex items-baseline gap-1 rounded-full border border-outline-variant/50 bg-surface-container-lowest/45 px-2.5 py-1.5">
                <NumberInput
                  integer
                  emptyValue={1}
                  min={1}
                  max={30}
                  value={s.reps}
                  onValueChange={(v) =>
                    updateStep(idx, {
                      reps: v,
                    })
                  }
                  className="w-7 bg-transparent text-right text-body-medium font-bold text-on-surface tabular-nums outline-none"
                />
                <span className="text-label-small text-on-surface-variant">reps</span>
              </label>

              {/* Supprimer le palier */}
              <IconButton
                variant="standard"
                size="sm"
                icon={X}
                label={t(`Supprimer série ${idx + 1}`, `Delete set ${idx + 1}`)}
                disabled={steps.length <= 1}
                onClick={() => removeStep(idx)}
              />
            </div>
          ))}

          {steps.length < 6 && (
            <button
              type="button"
              onClick={addStep}
              className="flex w-full items-center justify-center gap-1.5 py-3 text-body-small font-semibold text-on-surface hover:text-on-surface active:bg-on-surface/[0.03]"
            >
              <Plus className="h-3.5 w-3.5" />
              {t("Ajouter une série d'échauffement", 'Add a warm-up set')}
            </button>
          )}
        </BentoBox>

        {/* Aperçu en direct selon charge de travail */}
        <BentoBox span={2} className="space-y-3 p-4 text-body-small">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-on-surface">
              {t('Aperçu pour charge de travail', 'Preview for working weight')}
            </span>
            <label className="flex items-baseline gap-1 rounded-full border border-outline-variant/50 bg-surface-container-lowest/45 px-3 py-1">
              <NumberInput
                min={0}
                emptyValue={0}
                value={warmupPreviewKg}
                onValueChange={(v) =>
                  setWarmupPreviewKg(
                    v,
                  )
                }
                className="w-12 bg-transparent text-right text-body-medium font-bold text-on-surface tabular-nums outline-none"
              />
              <span className="text-label-small text-on-surface-variant">kg</span>
            </label>
          </div>

          <div className="divide-y divide-outline-variant/50 border-t border-outline-variant/50 tabular-nums">
            {previewRamp.map((item) => (
              <div
                key={item.stepNumber}
                className="flex items-center justify-between py-2"
              >
                <span className="text-on-surface-variant">
                  W{item.stepNumber} · {item.percent} %
                </span>
                <span className="font-semibold text-on-surface">
                  {item.weightKg} kg × {item.reps} reps
                </span>
              </div>
            ))}
          </div>
          <p className="text-label-small text-outline">
            {t(
              `Arrondi à ${settings.weightRoundStepKg} kg · minimum barre ${settings.defaultBarWeightKg} kg sur exercices barre.`,
              `Rounded to ${settings.weightRoundStepKg} kg · bar minimum ${settings.defaultBarWeightKg} kg on barbell exercises.`,
            )}
          </p>
        </BentoBox>

        <Button
          variant="outlined"
          size="sm"
          fullWidth
          onClick={() =>
            updateSettings({ warmupRampSteps: DEFAULT_WARMUP_RAMP_STEPS })
          }
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t('Réinitialiser la rampe par défaut', 'Reset default ramp')}
        </Button>
      </div>
    )
  }

  if (subPage === 'overload') {
    return (
      <div className="space-y-4">
        {renderSubHeader(t('Surcharge progressive', 'Progressive overload'), t('Règles par défaut des séances', 'Default workout rules'))}

        <BentoBox span={2} className="space-y-3.5 p-4 text-body-small">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-body-medium font-semibold text-on-surface">
                {t('Activer les suggestions', 'Enable suggestions')}
              </p>
              <p className="text-outline">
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
              <label className="flex items-center justify-between rounded-2xl bg-surface-container-lowest/40 px-3 py-2.5">
                <span className="text-on-surface-variant">{t('Incrément (kg)', 'Increment (kg)')}</span>
                <NumberInput
                  min={0.5}
                  emptyValue={2.5}
                  value={settings.defaultOverload.weightStepKg}
                  onValueChange={(v) =>
                    updateSettings({
                      defaultOverload: {
                        ...settings.defaultOverload,
                        weightStepKg: v,
                      },
                    })
                  }
                  className="w-14 bg-transparent text-right font-bold text-on-surface outline-none"
                />
              </label>
            ) : (
              <label className="flex items-center justify-between rounded-2xl bg-surface-container-lowest/40 px-3 py-2.5">
                <span className="text-on-surface-variant">{t('Incrément (reps)', 'Increment (reps)')}</span>
                <NumberInput
                  min={1}
                  integer
                  emptyValue={1}
                  value={settings.defaultOverload.repStep}
                  onValueChange={(v) =>
                    updateSettings({
                      defaultOverload: {
                        ...settings.defaultOverload,
                        repStep: v,
                      },
                    })
                  }
                  className="w-14 bg-transparent text-right font-bold text-on-surface outline-none"
                />
              </label>
            )}
            <label className="flex items-center justify-between rounded-2xl bg-surface-container-lowest/40 px-3 py-2.5">
              <span className="text-on-surface-variant">{t('Reps cibles', 'Target reps')}</span>
              <NumberInput
                min={1}
                integer
                emptyValue={10}
                value={settings.defaultOverload.targetReps}
                onValueChange={(v) =>
                  updateSettings({
                    defaultOverload: {
                      ...settings.defaultOverload,
                      targetReps: v,
                    },
                  })
                }
                className="w-14 bg-transparent text-right font-bold text-on-surface outline-none"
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

        <BentoBox span={2} className="space-y-3 p-4 text-body-small">
          <p className="text-body-medium font-semibold text-on-surface">
            {t('Poids des muscles secondaires', 'Secondary muscle weight')}
          </p>
          <p className="text-on-surface-variant">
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
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-outline-variant/50 bg-surface-container-lowest/45 text-on-surface-variant',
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

  if (subPage === 'haptics') {
    const master = settings.hapticsEnabled !== false
    const strength = hapticStrengthOf(settings)
    const duration = hapticDurationOf(settings)
    const setCategory = (category: HapticCategory, on: boolean) =>
      updateSettings({
        hapticCategories: { ...settings.hapticCategories, [category]: on },
      })

    return (
      <div className="space-y-4 pb-6">
        {renderSubHeader(
          t('Retours haptiques', 'Haptic feedback'),
          t('Intensité et types de vibrations', 'Strength and kinds of vibrations'),
        )}

        <BentoBox span={2} className="p-0">
          <SwitchRow
            icon={Vibrate}
            label={t('Activer les retours haptiques', 'Enable haptic feedback')}
            description={t('Vibrations légères quand on touche l’écran', 'Light vibrations when tapping the screen')}
            checked={master}
            onChange={(checked) => updateSettings({ hapticsEnabled: checked })}
          />
        </BentoBox>

        <section className="space-y-2">
          <SectionTitle>{t('Ressenti', 'Feel')}</SectionTitle>
          <BentoBox
            span={2}
            className={cn('space-y-5 p-4 pt-5', !master && 'pointer-events-none opacity-[0.38]')}
          >
            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-body-large text-on-surface">{t('Intensité', 'Strength')}</p>
                <span className="text-label-large text-primary tabular-nums">{strength} %</span>
              </div>
              <Slider
                label={t('Intensité des vibrations', 'Vibration strength')}
                min={HAPTIC_STRENGTH.min}
                max={HAPTIC_STRENGTH.max}
                step={HAPTIC_STRENGTH.step}
                value={strength}
                formatValue={(v) => `${v} %`}
                disabled={!master}
                onChange={(v) => {
                  updateSettings({ hapticStrength: v })
                  previewHaptic(v, duration)
                }}
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-body-large text-on-surface">{t('Durée', 'Duration')}</p>
                <span className="text-label-large text-primary tabular-nums">{duration} ms</span>
              </div>
              <Slider
                label={t('Durée des vibrations', 'Vibration duration')}
                min={HAPTIC_DURATION.min}
                max={HAPTIC_DURATION.max}
                step={HAPTIC_DURATION.step}
                value={duration}
                formatValue={(v) => `${v} ms`}
                disabled={!master}
                onChange={(v) => {
                  updateSettings({ hapticDurationMs: v })
                  previewHaptic(strength, v)
                }}
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-body-medium text-on-surface-variant">
                {t('Fais glisser pour ressentir chaque réglage.', 'Drag to feel each setting.')}
              </p>
              <Button
                variant="tonal"
                size="sm"
                icon={Vibrate}
                data-haptic="none"
                onClick={() => previewHaptic(strength, duration)}
              >
                {t('Tester', 'Test')}
              </Button>
            </div>
          </BentoBox>
        </section>

        <section className="space-y-2">
          <SectionTitle>{t('Quand vibrer', 'When to vibrate')}</SectionTitle>
          <BentoBox span={2} className="m3-list p-0">
            {HAPTIC_CATEGORY_ROWS.map((row) => (
              <SwitchRow
                key={row.category}
                icon={row.icon}
                label={t(row.fr, row.en)}
                description={t(row.descFr, row.descEn)}
                checked={isHapticCategoryOn(settings, row.category)}
                disabled={!master}
                onChange={(checked) => setCategory(row.category, checked)}
              />
            ))}
            <SwitchRow
              icon={Timer}
              label={t('Fin du repos', 'End of rest')}
              description={t('Longue vibration quand le chrono se termine', 'Long vibration when the timer ends')}
              checked={settings.restVibrationEnabled}
              onChange={(checked) => updateSettings({ restVibrationEnabled: checked })}
            />
          </BentoBox>
          <p className="px-4 text-body-small text-on-surface-variant">
            {t(
              'La vibration de fin de repos reste indépendante de l’interrupteur général.',
              'The end-of-rest vibration does not depend on the main switch.',
            )}
          </p>
        </section>
      </div>
    )
  }

  if (subPage === 'theme') {
    return (
      <div className="space-y-4">
        {renderSubHeader(t('Thème', 'Theme'), t('Interface et couleurs', 'Interface and colors'))}
        <ThemeSettingsPanel />
      </div>
    )
  }

  if (subPage === 'app-icon') {
    const icon = getAppIconVariant(settings.appIcon).id
    return (
      <div className="space-y-5 pb-6">
        {renderSubHeader(t('Icône de l’app', 'App icon'), t('Logo affiché pour Motion', 'Logo shown for Motion'))}

        <BentoBox span={2}>
          <AppIconHero icon={icon} name="Motion" />
        </BentoBox>

        <section className="space-y-2">
          <SectionTitle>{t('Choisir une icône', 'Choose an icon')}</SectionTitle>
          <BentoBox span={2} className="p-4 pt-5">
            <AppIconPicker
              value={icon}
              onChange={(id) => {
                updateSettings({ appIcon: id })
                applyAppIcon(id)
              }}
            />
          </BentoBox>
          <p className="px-4 text-body-small text-on-surface-variant">
            {t(
              'Sur Android, l’icône de l’écran d’accueil change quand tu quittes l’app. Les deux interfaces partagent ce choix.',
              'On Android, the home screen icon changes when you leave the app. Both interfaces share this choice.',
            )}
          </p>
        </section>
      </div>
    )
  }

  if (subPage === 'colors') {
    return (
      <div className="space-y-4">
        {renderSubHeader(t('Couleurs des séances', 'Workout colors'), t('Étiquettes visuelles libres', 'Free visual labels'))}

        <p className="px-1 text-body-medium text-on-surface-variant">
          {t("Les couleurs servent uniquement à organiser visuellement tes modèles et ton journal. Donne-leur le nom que tu veux.", 'Colors only organize your templates and log visually. Name them however you like.')}
        </p>

        <div className="m3-list">
          {WORKOUT_COLORS.map((c) => {
            const custom = settings.colorTags[c.id] ?? ''
            return (
              <label key={c.id} className="flex min-h-16 items-center gap-4 py-2 pr-2 pl-4">
                <ColorSwatch color={c.hex} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block text-label-medium text-on-surface-variant">{c.label}</span>
                  <input
                    type="text"
                    value={custom}
                    placeholder={t('Nom personnalisé…', 'Custom name…')}
                    onChange={(e) =>
                      updateSettings({ colorTags: { ...settings.colorTags, [c.id]: e.target.value } })
                    }
                    className="w-full bg-transparent text-body-large text-on-surface placeholder:text-outline outline-none"
                  />
                </span>
                {custom && (
                  <IconButton
                    variant="standard"
                    icon={X}
                    label={t(`Revenir à ${c.label}`, `Back to ${c.label}`)}
                    onClick={(e) => {
                      e.preventDefault()
                      const next = { ...settings.colorTags }
                      delete next[c.id]
                      updateSettings({ colorTags: next })
                    }}
                  />
                )}
              </label>
            )
          })}
        </div>

        <Button
          variant="tonal"
          fullWidth
          icon={RotateCcw}
          disabled={Object.values(settings.colorTags).every((v) => !v)}
          onClick={() => updateSettings({ colorTags: {} })}
        >
          {t('Revenir aux noms simples', 'Revert to simple names')}
        </Button>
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
      <PageHeader title={t('Paramètres', 'Settings')} onBack={onBack} />

      {/* Section Général (Mon compte) */}
      <section className="space-y-2">
        <SectionTitle>
          {t('Général', 'General')}
        </SectionTitle>
        <BentoBox span={2} className="m3-list p-0">
          <SettingRow
            icon={Globe}
            label={t('Langue', 'Language')}
          >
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
          </SettingRow>

          <SettingRow
            icon={Calendar}
            label={t('Début de semaine', 'Week starts on')}
          >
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
          </SettingRow>

          <SettingRow
            icon={Target}
            label={t('Objectif hebdo', 'Weekly goal')}
            description={t('Séances par semaine', 'Workouts per week')}
          >
            <div className="flex items-center gap-1 rounded-full border border-outline-variant/50 bg-surface-container-lowest/40 p-1">
              <IconButton
                variant="standard"
                size="sm"
                icon={Minus}
                label={t('Diminuer l’objectif', 'Decrease goal')}
                disabled={(settings.weeklyWorkoutGoal ?? 4) <= 1}
                onClick={() =>
                  updateSettings({
                    weeklyWorkoutGoal: Math.max(1, (settings.weeklyWorkoutGoal ?? 4) - 1),
                  })
                }
              />
              <span className="w-6 text-center text-body-medium font-semibold text-on-surface tabular-nums">
                {settings.weeklyWorkoutGoal ?? 4}
              </span>
              <IconButton
                variant="standard"
                size="sm"
                icon={Plus}
                label={t('Augmenter l’objectif', 'Increase goal')}
                disabled={(settings.weeklyWorkoutGoal ?? 4) >= 14}
                onClick={() =>
                  updateSettings({
                    weeklyWorkoutGoal: Math.min(14, (settings.weeklyWorkoutGoal ?? 4) + 1),
                  })
                }
              />
            </div>
          </SettingRow>

          <SettingRow
            icon={Gauge}
            label={t('Formule 1RM', '1RM Formula')}
          >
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
          </SettingRow>

          <ListRow
            icon={Paintbrush}
            label={t('Thème', 'Theme')}
            value="Material"
            onClick={() => setSubPage('theme')}
          />

          <ListRow
            label={t('Icône de l’app', 'App icon')}
            leading={
              <span className="h-10 w-10 shrink-0 overflow-hidden rounded-full">
                <AppLogo icon={settings.appIcon} className="h-full w-full" />
              </span>
            }
            value={(() => {
              const v = getAppIconVariant(settings.appIcon)
              return t(v.label, v.labelEn)
            })()}
            onClick={() => setSubPage('app-icon')}
          />

          <ListRow
            icon={Palette}
            label={t('Couleurs des séances', 'Workout colors')}
            onClick={() => setSubPage('colors')}
          />
        </BentoBox>
      </section>

      {/* Section Paramètres d'entraînement */}
      <section className="space-y-2">
        <SectionTitle>
          {t('Entraînement', 'Workout Settings')}
        </SectionTitle>
        <BentoBox span={2} className="m3-list p-0">
          <ListRow
            icon={UserCheck}
            label={t('Carte musculaire', 'Muscle map')}
            value={secondaryMuscleLabel}
            onClick={() => setSubPage('muscle-map')}
          />

          <ListRow
            icon={Timer}
            label={t('Chronomètre', 'Timer')}
            value={
              settings.restTimerEnabled === false
                ? 'Off'
                : formatRestMMSS(settings.defaultRestSeconds)
            }
            onClick={() => setSubPage('timer')}
          />

          <ListRow
            icon={SlidersHorizontal}
            label={t('Arrondi & Disques', 'Round off & Plates')}
            value={`${settings.weightRoundStepKg} kg`}
            onClick={() => setSubPage('round-off')}
          />

          <ListRow
            icon={Flame}
            label={t("Rampe d'échauffement", 'Warm-up ramp')}
            value={
              <>
                {(settings.warmupRampSteps?.length > 0
                  ? settings.warmupRampSteps
                  : DEFAULT_WARMUP_RAMP_STEPS
                )
                  .map((s) => s.percent)
                  .join('·')}
                %
              </>
            }
            onClick={() => setSubPage('warmup-ramp')}
          />

          <ListRow
            icon={TrendingUp}
            label={t('Surcharge progressive', 'Progressive overload')}
            value={
              settings.defaultOverload.enabled
                ? settings.defaultOverload.mode === 'weight'
                  ? `+${settings.defaultOverload.weightStepKg} kg`
                  : `+${settings.defaultOverload.repStep} rep`
                : 'Off'
            }
            onClick={() => setSubPage('overload')}
          />

          <ListRow
            icon={Vibrate}
            label={t('Retours haptiques', 'Haptic feedback')}
            value={settings.hapticsEnabled === false ? 'Off' : `${hapticStrengthOf(settings)} %`}
            onClick={() => setSubPage('haptics')}
          />

          <SwitchRow
            icon={BarChart3}
            label={t('Résumé par exercice', 'Exercise block summary')}
            checked={settings.showExerciseSummaryInWorkout}
            ariaLabel={t("Afficher le résumé par bloc d'exercice", 'Show summary per exercise block')}
            onChange={(checked) =>
              updateSettings({ showExerciseSummaryInWorkout: checked })
            }
          />

          <SwitchRow
            icon={Disc}
            label={t('Calculateur de disques', 'Plate calculator')}
            checked={settings.showPlateCalculatorOnSets}
            ariaLabel={t('Afficher le calculateur de disques sur les séries', 'Show plate calculator on sets')}
            onChange={(checked) =>
              updateSettings({ showPlateCalculatorOnSets: checked })
            }
          />

          <SwitchRow
            icon={Sparkles}
            label={t('Afficher le RIR en en-tête', 'Show RIR in exercise header')}
            checked={settings.showRirInExerciseHeader}
            ariaLabel={t("Afficher le RIR en en-tête d'exercice", 'Show RIR in exercise header')}
            onChange={(checked) =>
              updateSettings({ showRirInExerciseHeader: checked })
            }
          />

          <SwitchRow
            icon={Flame}
            label={t('Afficher le calcul des calories', 'Show calorie calculation')}
            checked={settings.showCaloriesCalculation}
            ariaLabel={t('Afficher le calcul des calories', 'Show calorie calculation')}
            onChange={(checked) =>
              updateSettings({ showCaloriesCalculation: checked })
            }
          />

          <SwitchRow
            icon={Smartphone}
            label={t("Garder l'écran allumé en séance", 'Keep screen awake')}
            checked={settings.keepScreenAwake}
            ariaLabel={t("Ne pas verrouiller l'écran pendant la séance", 'Keep screen awake during workout')}
            onChange={(checked) =>
              updateSettings({ keepScreenAwake: checked })
            }
          />

          <SwitchRow
            icon={Clock}
            label={t('Heure de fin estimée en séance', 'Estimated finish time')}
            checked={settings.showEstimatedFinishTime}
            ariaLabel={t("Afficher l'heure de fin estimée", 'Show estimated finish time')}
            onChange={(checked) =>
              updateSettings({ showEstimatedFinishTime: checked })
            }
          />

          <SwitchRow
            icon={Maximize2}
            label={t('Chrono XL (barre agrandie)', 'XL timer')}
            checked={settings.largeActiveWorkoutBar}
            ariaLabel={t('Agrandir le compteur et la barre de séance active', 'Enlarge the counter and active workout bar')}
            onChange={(checked) =>
              updateSettings({ largeActiveWorkoutBar: checked })
            }
          />

          <SwitchRow
            icon={Smartphone}
            label={t('Clavier intégré pour les poids et reps', 'In-app keypad for weights and reps')}
            checked={settings.inAppKeypad ?? true}
            ariaLabel={t('Utiliser le clavier intégré pour les poids et reps', 'Use the in-app keypad for weights and reps')}
            onChange={(checked) =>
              updateSettings({ inAppKeypad: checked })
            }
          />
          <div className="space-y-2.5 px-4 py-3.5" data-setting="live-pr">
            <div className="flex items-center gap-3">
              <Trophy className="h-5 w-5 shrink-0 text-on-surface-variant" />
              <p className="text-body-medium font-medium text-on-surface">{t('Records en séance', 'Records during a workout')}</p>
            </div>
            <p className="text-body-small text-on-surface-variant">
              {livePrDisplay(settings.livePrDisplay) === 'badge'
                ? t('Une pastille « PR » sur les séries qui battent ton record (vide sur la prochaine série si elle en battrait un).', 'A "PR" dot on sets that beat your record (outlined on the next set if it would beat one).')
                : livePrDisplay(settings.livePrDisplay) === 'target'
                  ? t('Ton record sous le nom de chaque exercice ; la charge des séries qui le battent passe en doré, dès la saisie.', 'Your record under each exercise name; the weight of sets that beat it turns gold, as soon as you type it.')
                  : t('Les records ne sont annoncés qu’à la fin de la séance.', 'Records are only shown at the end of the workout.')}
            </p>
            <SegmentedControl
              layoutId="settings-live-pr"
              value={livePrDisplay(settings.livePrDisplay)}
              onChange={(value) => updateSettings({ livePrDisplay: value })}
              options={[
                { value: 'badge', label: t('Pastille PR', 'PR dot') },
                { value: 'target', label: t('Poids surligné', 'Highlighted weight') },
                { value: 'off', label: t('Aucun', 'Off') },
              ]}
            />
          </div>
        </BentoBox>
      </section>

      {/* Section Outils & Données */}
      <section className="space-y-2">
        <SectionTitle>
          {t('Outils & Données', 'Tools & Data')}
        </SectionTitle>
        <BentoBox span={2} className="m3-list p-0">
          {onOpenCalculators && (
            <ListRow
              icon={Calculator}
              label={t('Calculateurs', 'Calculators')}
              onClick={onOpenCalculators}
            />
          )}

          <div className="space-y-3 p-4 text-body-small">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />

            <Button
              variant="tonal"
              size="sm"
              fullWidth
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4 text-on-surface" />
              {t('Importer un export CSV StrengthLog', 'Import a StrengthLog CSV export')}
            </Button>

            {importPreview && (
              <div className="space-y-2 rounded-2xl border border-success/30 bg-success/10 p-3">
                <p className="font-semibold text-on-surface">
                  {t('Prêt à importer :', 'Ready to import:')} {importPreview.workoutsCount}{' '}
                  {t('séances', 'workouts')} ({importPreview.setsCount} {t('séries', 'sets')})
                  {importPreview.newExercisesCount > 0
                    ? t(
                        ` + ${importPreview.newExercisesCount} nouveaux exercices`,
                        ` + ${importPreview.newExercisesCount} new exercises`,
                      )
                    : ''}
                </p>
                {previousImportCount > 0 && (
                  <label className="flex items-center justify-between gap-3 text-body-medium text-on-surface">
                    <span>
                      {t(
                        `Remplacer les ${previousImportCount} séances déjà importées`,
                        `Replace the ${previousImportCount} workouts imported before`,
                      )}
                    </span>
                    <ToggleSwitch
                      checked={replacePreviousImports}
                      onChange={setReplacePreviousImports}
                      ariaLabel={t('Remplacer l’import précédent', 'Replace the previous import')}
                    />
                  </label>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="tonal"
                    size="sm"
                    onClick={() => setImportPreview(null)}
                  >
                    {t('Annuler', 'Cancel')}
                  </Button>
                  <Button
                    variant="success"
                    size="sm"
                    onClick={confirmCsvImport}
                  >
                    {t("Confirmer l'import", 'Confirm import')}
                  </Button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outlined"
                size="sm"
                className="flex"
                onClick={() => {
                  triggerFileDownload(
                    `sdf-lift-export-${toDateKey(new Date())}.csv`,
                    exportLogsToCsv(logs),
                    'text/csv;charset=utf-8;',
                  )
                  toast.success(t('Export CSV téléchargé', 'CSV export downloaded'))
                }}
              >
                <Download className="h-3.5 w-3.5" />
                {t('Exporter CSV', 'Export CSV')}
              </Button>
              <Button
                variant="outlined"
                size="sm"
                className="flex"
                onClick={() => {
                  triggerFileDownload(
                    `sdf-lift-backup-${toDateKey(new Date())}.json`,
                    JSON.stringify(
                      { templates, logs, customExercises, settings },
                      null,
                      2,
                    ),
                    'application/json',
                  )
                  toast.success(t('Sauvegarde JSON téléchargée', 'JSON backup downloaded'))
                }}
              >
                <Download className="h-3.5 w-3.5" />
                Backup JSON
              </Button>
            </div>
          </div>
        </BentoBox>
      </section>

      <AppUpdateSection />
    </div>
  )
}
