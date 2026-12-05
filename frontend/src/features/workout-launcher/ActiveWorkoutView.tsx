import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  BarChart2,
  BookmarkPlus,
  Check,
  CheckCheck,
  ChevronDown,
  ListChecks,
  Disc,
  Flame,
  HelpCircle,
  History,
  Link2,
  Unlink,
  MessageSquare,
  MoreVertical,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Settings,
  Star,
  TrendingUp,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { PlateCalculatorDrawer } from '@/components/tools/PlateCalculatorDrawer'
import { BentoBox } from '@/components/ui/BentoBox'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SortableList } from '@/components/ui/SortableList'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import {
  getAllExercises,
  getExerciseById,
  getMuscleLabel,
  matchesExerciseQuery,
} from '@/data/exerciseCatalog'
import { useI18n } from '@/lib/i18n'
import { SupersetGroup } from '@/components/workout/SupersetGroup'
import { groupSupersetBlocks, nextInGroupIndex } from '@/lib/superset'
import { getWorkoutColor, WORKOUT_COLORS } from '@/data/workoutColors'
import {
  ExerciseDetailView,
  type ExerciseDetailTab,
} from '@/features/stats/ExerciseDetailView'
import {
  computeQuickExerciseStats,
  computeWorkoutHighlights,
  estimateOneRepMax,
} from '@/lib/statsEngine'
import { computeOverloadSuggestion } from '@/lib/workoutTools'
import { toDateTimeInputValue, toLocalIso } from '@/lib/clock'
import { cn, formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { ActiveExerciseDraft, SetType } from '@/types/workout'
import { Sheet, SheetHeader } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { MenuItem } from '@/components/ui/MenuItem'
import { SearchField } from '@/components/ui/SearchField'
import { MaterialShape } from '@/components/ui/MaterialShape'
import { motion } from 'motion/react'
import { springs } from '@/theme'

function formatHHMMSS(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

interface ActiveWorkoutViewProps {
  onOpenGlobalSettings: () => void
}

export function ActiveWorkoutView({
  onOpenGlobalSettings,
}: ActiveWorkoutViewProps) {
  const {
    activeSession,
    logs,
    settings,
    setActiveSessionOpen,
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
    updateSettings,
    resetRestTimer,
  } = useAppData()

  const [reorderMode, setReorderMode] = useState(false)
  const [workoutConfigOpen, setWorkoutConfigOpen] = useState(false)
  const [cancelConfirm, setCancelConfirm] = useState(false)
  const [finishModalOpen, setFinishModalOpen] = useState(false)
  const [saveAsTplOnFinish, setSaveAsTplOnFinish] = useState(false)
  // Fin de séance avec des séries non cochées : on demande quoi en faire
  const [uncheckedPromptOpen, setUncheckedPromptOpen] = useState(false)
  const [includeUncheckedOnFinish, setIncludeUncheckedOnFinish] = useState(false)
  const [dateOverride, setDateOverride] = useState('')

  // Modales contextuelles (fidèles aux captures StrengthLog)
  const [setMenuTarget, setSetMenuTarget] = useState<{
    exerciseId: string
    setId: string
    subView: 'menu' | 'set-type' | 'quick-stats' | 'note'
  } | null>(null)

  const [exMenuTarget, setExMenuTarget] = useState<{
    exerciseId: string
    subView: 'menu' | 'quick-stats' | 'manage' | 'comment'
  } | null>(null)

  const [infoExId, setInfoExId] = useState<string | null>(null)
  const [pickerState, setPickerState] = useState<{
    open: boolean
    replacingExerciseId?: string
  }>({ open: false })
  const [exSearch, setExSearch] = useState('')

  const [plateCalcTarget, setPlateCalcTarget] = useState<{
    open: boolean
    exerciseId: string
    setId: string
    weightKg: number
  } | null>(null)

  const [inspectExercise, setInspectExercise] = useState<{
    exerciseId: string
    tab: ExerciseDetailTab
  } | null>(null)

  const { t, lang } = useI18n()
  const allExercises = useMemo(() => getAllExercises(), [lang])
  const filteredCatalog = useMemo(() => {
    return allExercises.filter((ex) => matchesExerciseQuery(ex, exSearch))
  }, [allExercises, exSearch])

  useEffect(() => {
    if (!settings.keepScreenAwake || !activeSession) return
    const nav = navigator as Navigator & {
      wakeLock?: {
        request: (type: 'screen') => Promise<{ release: () => Promise<void> }>
      }
    }
    let sentinel: { release: () => Promise<void> } | null = null
    let cancelled = false
    const acquire = async () => {
      try {
        const lock = await nav.wakeLock?.request('screen')
        if (cancelled) {
          await lock?.release()
        } else {
          sentinel = lock ?? null
        }
      } catch {
        // Wake Lock non supporté ou bloqué
      }
    }
    void acquire()
    return () => {
      cancelled = true
      void sentinel?.release().catch(() => {})
    }
  }, [settings.keepScreenAwake, Boolean(activeSession)])

  if (!activeSession) return null

  // Inspection d'une fiche exercice (Records / Historique) sans fermer la séance
  if (inspectExercise) {
    return (
      <div className="pb-16">
        <ExerciseDetailView
          exerciseId={inspectExercise.exerciseId}
          initialTab={inspectExercise.tab}
          onBack={() => setInspectExercise(null)}
        />
      </div>
    )
  }

  const colorMeta = getWorkoutColor(activeSession.colorId)

  const isEditing = Boolean(activeSession.editingLogId)

  const completeSession = (saveAsTemplate = false, includeUnchecked = false) => {
    // Date changée à la main : on garde l'heure réelle de début de séance
    const startTime = activeSession.startedAtIso.slice(10) || 'T12:00:00'
    const overrideIso =
      dateOverride && dateOverride !== activeSession.startedAtIso.slice(0, 10)
        ? `${dateOverride}${startTime}`
        : undefined
    const created = finishActiveSession(overrideIso, saveAsTemplate, includeUnchecked)
    if (!created) {
      toast.error(
        isEditing
          ? t('Il faut au moins une série avec des reps', 'At least one set with reps is required')
          : t('Coche au moins une série avec des reps pour enregistrer', 'Check at least one set with reps to save'),
      )
      return
    }
    setFinishModalOpen(false)
    if (isEditing) {
      toast.success(t('Séance modifiée', 'Workout updated'))
      return
    }
    const prs = computeWorkoutHighlights(created, logs)
    if (prs.length > 0) {
      toast.success(
        t(
          `${saveAsTemplate ? 'Séance & modèle enregistrés' : 'Séance enregistrée'} ! ${prs.length} nouveau${prs.length > 1 ? 'x' : ''} record${prs.length > 1 ? 's' : ''} (PR)`,
          `${saveAsTemplate ? 'Workout & template saved' : 'Workout saved'}! ${prs.length} new record${prs.length > 1 ? 's' : ''} (PR)`,
        ),
      )
    } else {
      toast.success(
        saveAsTemplate
          ? t(
              `Séance et modèle « ${created.title} » enregistrés`,
              `Workout and template "${created.title}" saved`,
            )
          : t(`Séance « ${created.title} » enregistrée`, `Workout "${created.title}" saved`),
      )
    }
  }

  const hasCompletedSet = activeSession.entries.some((e) =>
    e.sets.some((s) => s.completed && s.reps > 0),
  )
  // Séries non cochées mais remplies (reps > 0), regroupées par exercice
  const uncheckedByExercise = activeSession.entries
    .map((e) => ({
      exerciseId: e.exerciseId,
      count: e.sets.filter((s) => !s.completed && s.reps > 0).length,
    }))
    .filter((e) => e.count > 0)
  const uncheckedCount = uncheckedByExercise.reduce((acc, e) => acc + e.count, 0)

  const proceedToSave = (includeUnchecked: boolean) => {
    setUncheckedPromptOpen(false)
    setIncludeUncheckedOnFinish(includeUnchecked)
    if (!activeSession.templateId) {
      setSaveAsTplOnFinish(false)
      setFinishModalOpen(true)
      return
    }
    completeSession(false, includeUnchecked)
  }

  const handleFinish = () => {
    if (isEditing) {
      completeSession(false)
      return
    }
    // L'annulation de la dernière série validée masquerait les boutons du dialogue
    toast.dismiss('set-completed-undo')
    if (uncheckedCount > 0) {
      setUncheckedPromptOpen(true)
      return
    }
    if (!hasCompletedSet) {
      toast.error(t('Coche au moins une série avec des reps pour enregistrer', 'Check at least one set with reps to save'))
      return
    }
    proceedToSave(false)
  }

  const getSetMenuObjects = () => {
    if (!setMenuTarget) return null
    const entry = activeSession.entries.find(
      (e) => e.exerciseId === setMenuTarget.exerciseId,
    )
    const setObj = entry?.sets.find((s) => s.id === setMenuTarget.setId)
    if (!entry || !setObj) return null
    return { entry, setObj }
  }

  const getExMenuObject = () => {
    if (!exMenuTarget) return null
    return (
      activeSession.entries.find(
        (e) => e.exerciseId === exMenuTarget.exerciseId,
      ) ?? null
    )
  }

  const renderExerciseCard = (
    entry: ActiveExerciseDraft,
    _idx: number,
    dragHandle?: React.ReactNode,
  ) => {
    const def = getExerciseById(entry.exerciseId)
    if (!def) return null

    const rule = entry.overloadOverride ?? settings.defaultOverload
    // Pas de suggestion de charge quand on corrige une séance passée
    const overload = isEditing
      ? null
      : computeOverloadSuggestion(logs, entry.exerciseId, rule)
    const quick = computeQuickExerciseStats(logs, entry.exerciseId)

    let workingNum = 0

    return (
      <div key={entry.exerciseId} id={`ex-card-${entry.exerciseId}`} className="scroll-mt-20">
      <BentoBox span={2} className="overflow-hidden rounded-[32px] p-0">
        {/* En-tête de l'exercice façon StrengthLog */}
        <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {reorderMode && dragHandle}
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <p className="truncate text-title-large-emphasized text-on-surface">
                {def.name}
              </p>
              {settings.showRirInExerciseHeader &&
                quick.lastAvgRir !== null && (
                  <span className="shrink-0 rounded-full bg-on-surface/[0.08] px-2 py-0.5 text-[10px] font-semibold text-on-surface-variant tabular-nums">
                    RIR {quick.lastAvgRir}
                  </span>
                )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <IconButton
              variant="standard"
              size="sm"
              icon={HelpCircle}
              label={t('Infos muscles', 'Muscle info')}
              onClick={() =>
                setInfoExId((prev) =>
                  prev === entry.exerciseId ? null : entry.exerciseId,
                )
              }
            />
            <IconButton
              variant="standard"
              size="sm"
              icon={MoreVertical}
              label={t('Menu exercice', 'Exercise menu')}
              onClick={() =>
                setExMenuTarget({
                  exerciseId: entry.exerciseId,
                  subView: 'menu',
                })
              }
            />
          </div>
        </div>

        {/* Note exercice dédiée (fine ligne sous le titre façon StrengthLog) */}
        {entry.note?.trim() && (
          <button
            type="button"
            onClick={() =>
              setExMenuTarget({
                exerciseId: entry.exerciseId,
                subView: 'comment',
              })
            }
            className="flex w-full items-center gap-1.5 border-b border-outline-variant/50 px-3.5 py-1.5 text-left text-[11.5px] text-on-surface-variant hover:text-on-surface"
          >
            <MessageSquare className="h-3 w-3 shrink-0 text-outline" />
            <span className="truncate">{entry.note}</span>
          </button>
        )}

        {/* Infos muscles dépliables */}
        {infoExId === entry.exerciseId && (
          <div className="border-b border-outline-variant/50 bg-surface-container-lowest/35 px-3.5 py-2 text-[11.5px] text-on-surface-variant">
            <span className="font-semibold text-on-surface">
              {t('Muscles : ', 'Muscles: ')}
            </span>
            {def.primaryMuscles.map((m) => getMuscleLabel(m, lang)).join(', ')}
            {quick.lastTopSetLabel && (
              <span className="block pt-0.5 text-label-small text-outline">
                {t('Dernière perf : ', 'Last best: ')}
                {quick.lastTopSetLabel} ({quick.lastSessionDateLabel})
              </span>
            )}
          </div>
        )}

        {/* Suggestion de surcharge progressive */}
        {overload && (
          <div className="flex items-center justify-between border-b border-success/15 bg-success/[0.06] px-3.5 py-1.5 text-label-small text-success">
            <span className="flex items-center gap-1.5">
              <TrendingUp className="h-3 w-3 shrink-0" />
              <span>{overload.reason}</span>
            </span>
          </div>
        )}

        {/* Bouton + Échauffement */}
        <div className="flex items-center justify-between px-3.5 py-2">
          <button
            type="button"
            onClick={() => addSetToActiveExercise(entry.exerciseId, 'warmup')}
            className="flex items-center gap-1.5 text-body-small font-medium text-on-surface-variant hover:text-on-surface active:opacity-75"
          >
            <Plus className="h-3.5 w-3.5 text-on-surface-variant" />
            {t('Échauffement', 'Warm-up')}
          </button>
          <button
            type="button"
            onClick={() => {
              const targetKg =
                entry.sets.find((s) => s.setType !== 'warmup' && s.weightKg > 0)
                  ?.weightKg ??
                entry.sets.find((s) => s.setType !== 'warmup')?.weightKg ??
                60
              addWarmupRampToActiveExercise(entry.exerciseId)
              const pcts = settings.warmupRampSteps
                .map((s) => `${s.percent}%`)
                .join(' · ')
              toast.success(
                t(
                  `Rampe ajoutée (${pcts} de ${targetKg} kg)`,
                  `Warm-up ramp added (${pcts} of ${targetKg} kg)`,
                ),
              )
            }}
            className="text-label-small text-outline hover:text-on-surface-variant"
          >
            {t('+ Rampe auto', '+ Auto ramp')}
          </button>
        </div>

        {/* Lignes de séries fines et aérées façon StrengthLog */}
        <div className="space-y-0.5 px-2 pb-1">
          {entry.sets.map((s) => {
            const type: SetType = s.setType ?? (s.isWarmup ? 'warmup' : 'working')
            if (type === 'working') workingNum += 1

            return (
              <div
                key={s.id}
                className={cn(
                  'rounded-[16px] px-2 py-1.5 transition-colors duration-m3-medium-2',
                  s.completed ? 'bg-success-container/40' : 'bg-surface-container-high/60',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  {/* Badge rond type/numéro (clic = valider la série + auto chrono) */}
                  <button
                    type="button"
                    onClick={() => {
                      toggleActiveSetCompleted(entry.exerciseId, s.id)
                      if (!s.completed) {
                        // Superset : enchainer sur l'exercice suivant du groupe
                        const at = activeSession.entries.findIndex(
                          (e) => e.exerciseId === entry.exerciseId,
                        )
                        const nextIdx = nextInGroupIndex(activeSession.entries, at)
                        if (nextIdx >= 0) {
                          const nextId = activeSession.entries[nextIdx].exerciseId
                          window.setTimeout(() => {
                            document
                              .getElementById(`ex-card-${nextId}`)
                              ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                          }, 120)
                        }
                      }
                      if (!s.completed && !activeSession?.editingLogId) {
                        const exerciseId = entry.exerciseId
                        const setId = s.id
                        toast(t('Série validée', 'Set completed'), {
                          id: 'set-completed-undo',
                          duration: 4000,
                          action: {
                            label: t('Annuler', 'Undo'),
                            onClick: () => {
                              toggleActiveSetCompleted(exerciseId, setId)
                              resetRestTimer()
                            },
                          },
                        })
                      } else {
                        toast.dismiss('set-completed-undo')
                      }
                    }}
                    data-haptic={s.completed ? 'select' : 'success'}
                    data-haptic-category="setCheck"
                    aria-label={
                      s.completed ? t('Décocher la série', 'Uncheck set') : t('Valider la série', 'Complete set')
                    }
                    className="shrink-0 transition-transform active:scale-90"
                  >
                    {/* Expressive: the set badge morphs from a circle to a rotating clover when done */}
                    <MaterialShape
                      shape={s.completed ? 'clover4' : type === 'dropset' ? 'sunny' : 'circle'}
                      rotate={s.completed ? 45 : 0}
                      fill={
                        s.completed
                          ? 'fill-success'
                          : type === 'warmup'
                            ? 'fill-surface-container-highest'
                            : type === 'dropset'
                              ? 'fill-warning-container'
                              : 'fill-secondary-container'
                      }
                      className={cn(
                        'h-9 w-9 text-label-large-emphasized',
                        s.completed
                          ? 'text-on-success'
                          : type === 'dropset'
                            ? 'text-on-warning-container'
                            : type === 'warmup'
                              ? 'text-on-surface-variant'
                              : 'text-on-secondary-container',
                      )}
                    >
                      {s.completed ? (
                        <Check className="h-4 w-4" strokeWidth={3} />
                      ) : type === 'warmup' ? (
                        'W'
                      ) : type === 'dropset' ? (
                        <Flame className="h-3.5 w-3.5" />
                      ) : (
                        workingNum
                      )}
                    </MaterialShape>
                  </button>

                  {/* Zone centrale aérée Charge (kg) + Reps */}
                  <div className="flex flex-1 items-center justify-center gap-8 pl-2">
                    <div className="flex items-baseline justify-end gap-1">
                      <input
                        type="number"
                        step="0.5"
                        inputMode="decimal"
                        value={s.weightKg}
                        onChange={(e) =>
                          updateActiveSet(entry.exerciseId, s.id, {
                            weightKg: Math.max(
                              0,
                              parseFloat(e.target.value) || 0,
                            ),
                          })
                        }
                        className="w-12 bg-transparent text-right text-body-medium font-semibold text-on-surface tabular-nums outline-none"
                      />
                      <span className="text-label-small text-on-surface-variant">kg</span>
                    </div>

                    <div className="flex items-baseline justify-end gap-1">
                      <input
                        type="number"
                        inputMode="numeric"
                        value={s.reps}
                        onChange={(e) =>
                          updateActiveSet(entry.exerciseId, s.id, {
                            reps: Math.max(0, parseInt(e.target.value, 10) || 0),
                          })
                        }
                        className="w-9 bg-transparent text-right text-body-medium font-semibold text-on-surface tabular-nums outline-none"
                      />
                      <span className="text-label-small text-on-surface-variant">reps</span>
                    </div>
                  </div>

                  {/* Raccourci discret disques + Menu série ⋮ */}
                  <div className="flex shrink-0 items-center gap-0.5">
                    {settings.showPlateCalculatorOnSets && (
                      <IconButton
                        variant="standard"
                        size="xs"
                        icon={Disc}
                        label={t('Calculateur de disques', 'Plate calculator')}
                        onClick={() =>
                          setPlateCalcTarget({
                            open: true,
                            exerciseId: entry.exerciseId,
                            setId: s.id,
                            weightKg: s.weightKg,
                          })
                        }
                      />
                    )}
                    <IconButton
                      variant="standard"
                      size="xs"
                      icon={MoreVertical}
                      label={t('Options de la série', 'Set options')}
                      onClick={() =>
                        setSetMenuTarget({
                          exerciseId: entry.exerciseId,
                          setId: s.id,
                          subView: 'menu',
                        })
                      }
                    />
                  </div>
                </div>

                {s.note?.trim() && (
                  <p className="mt-1 flex items-center gap-1.5 pl-9 text-label-small text-on-surface-variant">
                    <MessageSquare className="h-3 w-3 shrink-0 text-outline" />
                    <span className="truncate">{s.note}</span>
                  </p>
                )}
              </div>
            )
          })}
        </div>

        {/* Bouton + Série & Résumé optionnel de bloc */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2">
          <button
            type="button"
            onClick={() => addSetToActiveExercise(entry.exerciseId, 'working')}
            className="flex items-center gap-1.5 text-body-small font-medium text-on-surface-variant hover:text-on-surface active:opacity-75"
          >
            <Plus className="h-3.5 w-3.5 text-on-surface-variant" />
            {t('Série', 'Set')}
          </button>
          {settings.showExerciseSummaryInWorkout && entry.sets.length > 0 && (
            <span className="text-label-small text-outline tabular-nums">
              {formatFrenchNumber(
                Math.round(
                  entry.sets.reduce(
                    (acc, s) =>
                      s.setType === 'warmup' ? acc : acc + s.weightKg * s.reps,
                    0,
                  ),
                ),
              )}{' '}
              kg · 1RM{' '}
              {Math.max(
                0,
                ...entry.sets.map((s) => estimateOneRepMax(s.weightKg, s.reps)),
              )}{' '}
              kg
            </span>
          )}
        </div>
      </BentoBox>
      </div>
    )
  }

  const remainingSetsCount = activeSession.entries.reduce(
    (acc, e) => acc + e.sets.filter((s) => !s.completed).length,
    0,
  )
  const estFinishLabel =
    settings.showEstimatedFinishTime && remainingSetsCount > 0
      ? new Date(
          Date.now() +
            remainingSetsCount * (settings.defaultRestSeconds + 35) * 1000,
        ).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      : null

  const setMenuData = getSetMenuObjects()
  const exMenuObj = getExMenuObject()

  return (
    <div className="space-y-4 pb-16">
      {/* M3 Expressive "now playing" header: round/square icon buttons, giant timer,
          big pill pause button and a cookie-shaped finish button. */}
      <header className="-mx-4 space-y-5 rounded-b-[40px] bg-surface-container-low px-4 pt-safe pb-5">
        <div className="flex items-center justify-between gap-2 pt-2">
          <IconButton
            icon={ChevronDown}
            size="lg"
            label={t('Réduire la séance', 'Minimize workout')}
            onClick={() => setActiveSessionOpen(false)}
          />
          <div className="flex items-center gap-2">
            <IconButton
              icon={Settings}
              size="lg"
              square
              label={t('Réglages séance', 'Workout settings')}
              onClick={() => setWorkoutConfigOpen(true)}
            />
            <IconButton
              icon={X}
              size="lg"
              square
              variant="error"
              label={t('Annuler la séance', 'Cancel workout')}
              onClick={() => setCancelConfirm(true)}
            />
          </div>
        </div>

        <div className="px-1">
          <div className="flex items-center gap-2">
            <MaterialShape shape="cookie6" className="h-4 w-4" style={{ color: colorMeta.hex }} fill="fill-current" />
            <p className="truncate text-title-large-emphasized text-on-surface">{activeSession.title}</p>
          </div>
          {isEditing ? (
            <p className="mt-1 text-display-small-emphasized text-warning">
              {t('Modification', 'Editing')}
            </p>
          ) : (
            <>
              <p className="mt-3 flex items-center gap-2 text-label-large text-on-surface-variant">
                {t('Durée de la séance', 'Workout time')}
                {activeSession.paused && (
                  <span className="rounded-full bg-tertiary-container px-2.5 py-0.5 text-label-medium-emphasized text-on-tertiary-container">
                    {t('En pause', 'Paused')}
                  </span>
                )}
              </p>
              <p
                className={cn(
                  'text-[64px] leading-[1] font-[700] tracking-[-0.03em] tabular-nums transition-opacity',
                  activeSession.paused ? 'text-on-surface-variant opacity-60' : 'text-primary',
                )}
              >
                {formatHHMMSS(activeSession.elapsedSeconds)}
              </p>
            </>
          )}
          {!isEditing && estFinishLabel && (
            <p className="mt-1 text-body-medium text-on-surface-variant tabular-nums">
              {t('Fin estimée', 'Estimated end')} ~{estFinishLabel}
            </p>
          )}
        </div>

        <div className="flex items-center gap-3">
          {!isEditing && (
            <Button
              size="md"
              variant="container"
              icon={activeSession.paused ? Play : Pause}
              iconClassName="fill-current"
              className="h-16 flex-1 text-title-large-emphasized"
              onClick={() => updateActiveSessionMeta({ paused: !activeSession.paused })}
            >
              {activeSession.paused ? t('Reprendre', 'Resume') : 'Pause'}
            </Button>
          )}
          <motion.button
            type="button"
            data-haptic="success"
            data-haptic-category="workoutFinish"
            onClick={handleFinish}
            whileTap={{ scale: 0.92, rotate: 30 }}
            transition={springs.fastSpatial}
            aria-label={
              isEditing
                ? t('Enregistrer les modifications', 'Save changes')
                : t('Terminer la séance', 'Finish workout')
            }
            className={isEditing ? 'flex-1' : ''}
          >
            <MaterialShape
              shape="cookie9"
              fill="fill-success"
              className={isEditing ? 'h-16 w-full' : 'h-16 w-16'}
            >
              <Check className="h-7 w-7 text-on-success" strokeWidth={2.8} />
            </MaterialShape>
          </motion.button>
        </div>
      </header>

      {isEditing && (
        <BentoBox span={2} className="space-y-px overflow-hidden p-0 text-body-medium">
          <label className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-on-surface-variant">{t('Date & heure', 'Date & time')}</span>
            <input
              type="datetime-local"
              value={toDateTimeInputValue(activeSession.startedAtIso)}
              max={toDateTimeInputValue(toLocalIso(new Date()))}
              onChange={(e) => {
                if (!e.target.value) return
                updateActiveSessionMeta({ startedAtIso: `${e.target.value}:00` })
              }}
              className="bg-transparent text-right font-semibold text-on-surface outline-none [color-scheme:dark]"
            />
          </label>
          <label className="flex items-center justify-between gap-3 border-t border-outline-variant/50 px-4 py-3">
            <span className="text-on-surface-variant">{t('Durée', 'Duration')}</span>
            <span className="flex items-center gap-1">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={600}
                value={activeSession.editDurationMinutes ?? ''}
                onChange={(e) =>
                  updateActiveSessionMeta({
                    editDurationMinutes: Math.min(600, Math.max(1, Number(e.target.value) || 1)),
                  })
                }
                className="w-14 bg-transparent text-right font-semibold text-on-surface tabular-nums outline-none"
              />
              <span className="text-outline">min</span>
            </span>
          </label>
          <p className="border-t border-outline-variant/50 px-4 py-2.5 text-label-small text-outline">
            {t(
              'Corrige charges, reps, séries ou exercices puis valide avec ✓. Toute série avec des reps est enregistrée.',
              'Fix weights, reps, sets or exercises then save with ✓. Every set with reps is kept.',
            )}
          </p>
        </BentoBox>
      )}

      {reorderMode && (
        <div className="flex items-center justify-between rounded-2xl border border-outline-variant bg-on-surface/[0.06] px-3.5 py-2 text-body-small text-on-surface">
          <span>{t('Glisse les poignées pour réordonner', 'Drag the handles to reorder')}</span>
          <button
            type="button"
            onClick={() => setReorderMode(false)}
            className="font-bold text-on-surface"
          >
            {t('Terminé', 'Done')}
          </button>
        </div>
      )}

      {/* Liste des exercices */}
      {activeSession.entries.length === 0 ? (
        <BentoBox span={2} className="p-6 text-center text-body-medium text-outline">
          {t('Aucun exercice dans cette séance. Ajoute ton premier exercice ci-dessous.', 'No exercises in this workout. Add your first exercise below.')}
        </BentoBox>
      ) : reorderMode ? (
        <SortableList
          items={activeSession.entries.map((e) => ({
            ...e,
            id: e.exerciseId,
          }))}
          onReorder={reorderActiveExercises}
          className="space-y-3"
          renderItem={(item, idx, handle) =>
            renderExerciseCard(item, idx, handle)
          }
        />
      ) : (
        <div className="space-y-3">
          {groupSupersetBlocks(activeSession.entries).map((block) => {
            const cards = activeSession.entries
              .slice(block.start, block.start + block.count)
              .map((entry, k) => renderExerciseCard(entry, block.start + k))
            return block.supersetId ? (
              <SupersetGroup key={block.supersetId} ordinal={block.ordinal}>
                {cards}
              </SupersetGroup>
            ) : (
              cards
            )
          })}
        </div>
      )}

      {/* Bouton + Ajouter un exercice */}
      <button
        type="button"
        onClick={() => {
          setExSearch('')
          setPickerState({ open: true })
        }}
        className="state-layer flex h-16 w-full items-center justify-center gap-2 rounded-full bg-secondary-container text-title-medium-emphasized text-on-secondary-container active:scale-[0.99]"
      >
        <Plus className="h-6 w-6" />
        {t('Ajouter un exercice', 'Add exercise')}
      </button>

      {/* Confirmation annuler séance */}
      {cancelConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/80 px-4 backdrop-blur-sm">
          <div className="bento-surface w-full max-w-sm space-y-4 rounded-[26px] p-5">
            <p className="text-body-large font-bold text-on-surface">
              {isEditing
                ? t('Annuler les modifications ?', 'Discard changes?')
                : t('Abandonner cette séance ?', 'Discard this workout?')}
            </p>
            <p className="text-body-small text-on-surface-variant">
              {isEditing
                ? t(
                    'La séance enregistrée restera telle qu’elle était.',
                    'The saved workout will stay as it was.',
                  )
                : t(
                    'Les séries saisies pour cette séance en cours ne seront pas enregistrées dans ton journal.',
                    'The sets entered for this workout will not be saved to your log.',
                  )}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="tonal"
                size="sm"
                onClick={() => setCancelConfirm(false)}
              >
                {t('Continuer', 'Continue')}
              </Button>
              <Button
                variant="error"
                size="sm"
                onClick={() => {
                  setCancelConfirm(false)
                  cancelActiveSession()
                }}
              >
                {isEditing ? t('Annuler', 'Discard') : t('Abandonner', 'Discard')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation fin de séance libre + choix couleur si enregistrée en modèle */}
      {finishModalOpen && (
        <div
          onClick={() => setFinishModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/80 px-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bento-surface w-full max-w-sm space-y-4 rounded-[26px] p-5 text-body-small"
          >
            <div className="flex items-center justify-between">
              <p className="text-body-large font-bold text-on-surface">
                {t('Enregistrer la séance', 'Save workout')}
              </p>
              <IconButton
                size="sm"
                icon={X}
                label={t('Fermer', 'Close')}
                onClick={() => setFinishModalOpen(false)}
              />
            </div>

            <label className="block space-y-1">
              <span className="text-on-surface-variant">{t('Nom', 'Name')}</span>
              <input
                type="text"
                value={activeSession.title}
                onChange={(e) =>
                  updateActiveSessionMeta({ title: e.target.value })
                }
                className="w-full rounded-2xl border border-outline-variant/50 bg-surface-container-lowest/45 px-3 py-2 text-body-medium font-semibold text-on-surface outline-none"
              />
            </label>

            <div className="flex items-center justify-between rounded-2xl border border-outline-variant/50 bg-surface-container-lowest/45 px-3 py-2.5">
              <div>
                <p className="font-semibold text-on-surface">
                  {t('Enregistrer en tant que modèle', 'Save as template')}
                </p>
                <p className="text-label-small text-outline">
                  {t('Réutilisable dans Mes workouts', 'Reusable in My workouts')}
                </p>
              </div>
              <ToggleSwitch
                checked={saveAsTplOnFinish}
                ariaLabel={t('Enregistrer en tant que modèle', 'Save as template')}
                onChange={setSaveAsTplOnFinish}
              />
            </div>

            {saveAsTplOnFinish && (
              <div className="space-y-1.5">
                <span className="text-on-surface-variant">{t('Couleur du modèle', 'Template color')}</span>
                <div className="grid grid-cols-8 gap-1.5">
                  {WORKOUT_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => updateActiveSessionMeta({ colorId: c.id })}
                      aria-label={getWorkoutColor(c.id).defaultTag}
                      className={cn(
                        'flex h-8 w-full items-center justify-center rounded-lg border',
                        activeSession.colorId === c.id
                          ? 'scale-105 border-primary ring-2 ring-outline'
                          : 'border-outline-variant opacity-75',
                      )}
                      style={{ backgroundColor: c.hex }}
                    >
                      {activeSession.colorId === c.id && (
                        <Check
                          className="h-3.5 w-3.5 text-on-primary"
                          strokeWidth={3}
                        />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button
                variant="tonal"
                size="sm"
                onClick={() => setFinishModalOpen(false)}
              >
                {t('Continuer', 'Continue')}
              </Button>
              <Button
                variant="success"
                size="sm"
                data-haptic="success"
                data-haptic-category="workoutFinish"
                onClick={() => completeSession(saveAsTplOnFinish, includeUncheckedOnFinish)}
              >
                {t('Enregistrer', 'Save')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Fin de séance avec des séries non cochées : tout valider ou les ignorer */}
      <Sheet open={uncheckedPromptOpen} onOpenChange={setUncheckedPromptOpen}>
        <SheetHeader
          icon={ListChecks}
          title={t('Séries non validées', 'Unchecked sets')}
          description={t(
            `${uncheckedCount} série${uncheckedCount > 1 ? 's' : ''} remplie${uncheckedCount > 1 ? 's' : ''} mais pas cochée${uncheckedCount > 1 ? 's' : ''}. Que veux-tu en faire ?`,
            `${uncheckedCount} set${uncheckedCount > 1 ? 's are' : ' is'} filled in but not checked. What should we do with ${uncheckedCount > 1 ? 'them' : 'it'}?`,
          )}
          showDescription
        />

        <div className="no-scrollbar m3-list mb-4 max-h-[34dvh] overflow-y-auto rounded-m3-large bg-surface-container">
          {uncheckedByExercise.map((item) => (
            <div
              key={item.exerciseId}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <span className="truncate text-body-large text-on-surface">
                {getExerciseById(item.exerciseId)?.name ?? item.exerciseId}
              </span>
              <span className="shrink-0 rounded-full bg-secondary-container px-2.5 py-0.5 text-label-large text-on-secondary-container tabular-nums">
                {item.count} {t(item.count > 1 ? 'séries' : 'série', item.count > 1 ? 'sets' : 'set')}
              </span>
            </div>
          ))}
        </div>

        <div className="space-y-2 pb-4">
          <Button
            variant="success"
            size="md"
            fullWidth
            icon={CheckCheck}
            data-haptic="success"
            data-haptic-category="workoutFinish"
            onClick={() => proceedToSave(true)}
          >
            {t(
              `Valider ${uncheckedCount > 1 ? `les ${uncheckedCount} séries` : 'la série'} et terminer`,
              `Complete ${uncheckedCount > 1 ? `all ${uncheckedCount} sets` : 'the set'} and finish`,
            )}
          </Button>
          <Button
            variant="tonal"
            size="md"
            fullWidth
            disabled={!hasCompletedSet}
            data-haptic-category="workoutFinish"
            onClick={() => proceedToSave(false)}
          >
            {t('Terminer sans les enregistrer', 'Finish without them')}
          </Button>
          {!hasCompletedSet && (
            <p className="px-2 text-center text-body-small text-on-surface-variant">
              {t(
                'Aucune série cochée : sans les valider, il n’y aurait rien à enregistrer.',
                'No set is checked: without them there would be nothing to save.',
              )}
            </p>
          )}
          <Button
            variant="text"
            size="md"
            fullWidth
            onClick={() => setUncheckedPromptOpen(false)}
          >
            {t('Revenir à la séance', 'Back to workout')}
          </Button>
        </div>
      </Sheet>

      {/* Menu contextuel Série ⋮ (pasted-image-15-01-28 & 15-01-29) */}
      {setMenuTarget && setMenuData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/75 px-4 backdrop-blur-md"
          onClick={() => setSetMenuTarget(null)}
        >
          <div
            className="w-full max-w-sm space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Ligne de série mise en avant */}
            <div className="bento-surface flex items-center justify-between rounded-2xl px-4 py-3 text-body-medium font-semibold text-on-surface tabular-nums">
              <span>
                {setMenuData.setObj.setType === 'warmup'
                  ? t('Échauffement', 'Warm-up')
                  : setMenuData.setObj.setType === 'dropset'
                    ? 'Drop set'
                    : t('Série de travail', 'Working set')}
              </span>
              <span>
                {setMenuData.setObj.weightKg} kg × {setMenuData.setObj.reps} reps
              </span>
            </div>

            {setMenuTarget.subView === 'menu' && (
              <div className="m3-menu">
                <MenuItem
                  icon={BarChart2}
                  onClick={() =>
                    setSetMenuTarget({ ...setMenuTarget, subView: 'quick-stats' })
                  }
                >
                  {t('Quick stats & RIR', 'Quick stats & RIR')}
                </MenuItem>
                <MenuItem
                  icon={RefreshCw}
                  onClick={() =>
                    setSetMenuTarget({ ...setMenuTarget, subView: 'set-type' })
                  }
                >
                  {t('Type de série', 'Set type')}
                </MenuItem>
                <MenuItem
                  icon={Disc}
                  onClick={() => {
                    const target = setMenuTarget
                    setSetMenuTarget(null)
                    setPlateCalcTarget({
                      open: true,
                      exerciseId: target.exerciseId,
                      setId: target.setId,
                      weightKg: setMenuData.setObj.weightKg,
                    })
                  }}
                >
                  {t('Calculateur de disques', 'Plate calculator')}
                </MenuItem>
                <MenuItem
                  icon={Pencil}
                  onClick={() =>
                    setSetMenuTarget({ ...setMenuTarget, subView: 'note' })
                  }
                >
                  {t('Note sur la série', 'Set note')}
                </MenuItem>
                <MenuItem
                  destructive
                  icon={X}
                  onClick={() => {
                    removeActiveSet(setMenuTarget.exerciseId, setMenuTarget.setId)
                    setSetMenuTarget(null)
                  }}
                >
                  {t('Supprimer la série', 'Delete set')}
                </MenuItem>
              </div>
            )}

            {setMenuTarget.subView === 'set-type' && (
              <div className="bento-surface space-y-3 rounded-[22px] p-4">
                <div className="flex items-center justify-between text-body-medium font-semibold text-on-surface">
                  <span>{t('Type de série', 'Set type')}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSetMenuTarget({ ...setMenuTarget, subView: 'menu' })
                    }
                    className="text-body-small text-on-surface-variant hover:text-on-surface"
                  >
                    {t('Retour', 'Back')}
                  </button>
                </div>
                <SegmentedControl
                  layoutId="set-type-switch"
                  value={setMenuData.setObj.setType ?? 'working'}
                  onChange={(nextType) =>
                    updateActiveSet(setMenuTarget.exerciseId, setMenuTarget.setId, {
                      setType: nextType,
                    })
                  }
                  options={[
                    { value: 'working', label: t('Travail', 'Working') },
                    { value: 'warmup', label: t('Échauff.', 'Warm-up') },
                    { value: 'dropset', label: 'Drop set' },
                  ]}
                />
                <p className="text-label-small text-on-surface-variant">
                  {t(
                    "Les séries d'échauffement restent prises en compte dans tes PRs personnels.",
                    'Warm-up sets still count toward your personal PRs.',
                  )}
                </p>
              </div>
            )}

            {setMenuTarget.subView === 'quick-stats' && (
              <div className="bento-surface space-y-3 rounded-[22px] p-4">
                <div className="flex items-center justify-between text-body-medium font-semibold text-on-surface">
                  <span>Quick stats & RIR</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSetMenuTarget({ ...setMenuTarget, subView: 'menu' })
                    }
                    className="text-body-small text-on-surface-variant hover:text-on-surface"
                  >
                    {t('Retour', 'Back')}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 text-body-small">
                  <div className="rounded-xl bg-surface-container-lowest/45 p-3">
                    <p className="text-outline">{t('1RM estimé (série)', 'Estimated 1RM (set)')}</p>
                    <p className="mt-1 text-body-large font-bold text-on-surface tabular-nums">
                      {estimateOneRepMax(
                        setMenuData.setObj.weightKg,
                        setMenuData.setObj.reps,
                      )}{' '}
                      kg
                    </p>
                  </div>
                  <div className="rounded-xl bg-surface-container-lowest/45 p-3">
                    <p className="text-outline">{t('Tonnage série', 'Set tonnage')}</p>
                    <p className="mt-1 text-body-large font-bold text-on-surface tabular-nums">
                      {formatFrenchNumber(
                        setMenuData.setObj.weightKg * setMenuData.setObj.reps,
                      )}{' '}
                      kg
                    </p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <p className="text-body-small text-on-surface-variant">
                    {t('RIR (répétitions en réserve)', 'RIR (reps in reserve)')}
                  </p>
                  <div className="grid grid-cols-6 gap-1.5">
                    {[0, 1, 2, 3, 4, 5].map((rirVal) => (
                      <button
                        key={rirVal}
                        type="button"
                        onClick={() =>
                          updateActiveSet(
                            setMenuTarget.exerciseId,
                            setMenuTarget.setId,
                            { rir: rirVal },
                          )
                        }
                        className={cn(
                          'rounded-xl py-2 text-body-small font-bold tabular-nums',
                          setMenuData.setObj.rir === rirVal
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-lowest/50 text-on-surface-variant',
                        )}
                      >
                        {rirVal}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {setMenuTarget.subView === 'note' && (
              <div className="bento-surface space-y-3 rounded-[22px] p-4">
                <div className="flex items-center justify-between text-body-medium font-semibold text-on-surface">
                  <span>{t('Note sur la série', 'Set note')}</span>
                  <button
                    type="button"
                    onClick={() => setSetMenuTarget(null)}
                    className="text-body-small font-semibold text-success"
                  >
                    OK
                  </button>
                </div>
                <input
                  type="text"
                  value={setMenuData.setObj.note ?? ''}
                  onChange={(e) =>
                    updateActiveSet(
                      setMenuTarget.exerciseId,
                      setMenuTarget.setId,
                      { note: e.target.value },
                    )
                  }
                  placeholder={t('Ex: Pause en bas, tempo contrôlé…', 'E.g. Pause at the bottom, controlled tempo…')}
                  className="w-full rounded-xl border border-outline-variant/50 bg-surface-container-lowest/50 px-3 py-2.5 text-body-medium text-on-surface outline-none"
                  autoFocus
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Menu contextuel Exercice ⋮ (pasted-image-15-04-41) */}
      {exMenuTarget && exMenuObj && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/75 px-4 backdrop-blur-md"
          onClick={() => setExMenuTarget(null)}
        >
          <div
            className="w-full max-w-sm space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bento-surface rounded-2xl px-4 py-3 text-body-large font-bold text-on-surface">
              {getExerciseById(exMenuTarget.exerciseId)?.name}
            </div>

            {exMenuTarget.subView === 'menu' && (
              <div className="m3-menu">
                <MenuItem
                  icon={BarChart2}
                  onClick={() =>
                    setExMenuTarget({ ...exMenuTarget, subView: 'quick-stats' })
                  }
                >
                  {t('Quick stats (RIR & e1RM)', 'Quick stats (RIR & e1RM)')}
                </MenuItem>
                <MenuItem
                  icon={Star}
                  onClick={() => {
                    const id = exMenuTarget.exerciseId
                    setExMenuTarget(null)
                    setInspectExercise({ exerciseId: id, tab: 'records' })
                  }}
                >
                  Records
                </MenuItem>
                <MenuItem
                  icon={History}
                  onClick={() => {
                    const id = exMenuTarget.exerciseId
                    setExMenuTarget(null)
                    setInspectExercise({ exerciseId: id, tab: 'history' })
                  }}
                >
                  {t('Historique', 'History')}
                </MenuItem>
                <MenuItem
                  icon={Pencil}
                  onClick={() =>
                    setExMenuTarget({ ...exMenuTarget, subView: 'manage' })
                  }
                >
                  {t("Gérer l'exercice", 'Manage exercise')}
                </MenuItem>
                <MenuItem
                  icon={MessageSquare}
                  onClick={() =>
                    setExMenuTarget({ ...exMenuTarget, subView: 'comment' })
                  }
                >
                  {t('Commentaire', 'Comment')}
                </MenuItem>
                {(() => {
                  const at = activeSession.entries.findIndex(
                    (e) => e.exerciseId === exMenuTarget.exerciseId,
                  )
                  const canLink = at >= 0 && at < activeSession.entries.length - 1
                  const inGroup = Boolean(exMenuObj.supersetId)
                  return (
                    <>
                      {canLink && (
                        <MenuItem
                          icon={Link2}
                          onClick={() => {
                            linkActiveExerciseWithNext(exMenuTarget.exerciseId)
                            setExMenuTarget(null)
                          }}
                        >
                          {t(
                            'Créer un superset avec l’exercice suivant',
                            'Create a superset with the next exercise',
                          )}
                        </MenuItem>
                      )}
                      {inGroup && (
                        <MenuItem
                          icon={Unlink}
                          onClick={() => {
                            unlinkActiveExercise(exMenuTarget.exerciseId)
                            setExMenuTarget(null)
                          }}
                        >
                          {t('Retirer du superset', 'Remove from superset')}
                        </MenuItem>
                      )}
                    </>
                  )
                })()}
                <MenuItem
                  destructive
                  icon={X}
                  onClick={() => {
                    removeActiveExercise(exMenuTarget.exerciseId)
                    setExMenuTarget(null)
                  }}
                >
                  {t('Supprimer', 'Delete')}
                </MenuItem>
              </div>
            )}

            {exMenuTarget.subView === 'quick-stats' && (() => {
              const q = computeQuickExerciseStats(logs, exMenuTarget.exerciseId)
              return (
                <div className="bento-surface space-y-3 rounded-[22px] p-4">
                  <div className="flex items-center justify-between text-body-medium font-semibold text-on-surface">
                    <span>Quick stats</span>
                    <button
                      type="button"
                      onClick={() =>
                        setExMenuTarget({ ...exMenuTarget, subView: 'menu' })
                      }
                      className="text-body-small text-on-surface-variant hover:text-on-surface"
                    >
                      {t('Retour', 'Back')}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 text-body-small">
                    <div className="rounded-xl bg-surface-container-lowest/45 p-3">
                      <p className="text-outline">{t('1RM estimé', 'Estimated 1RM')}</p>
                      <p className="mt-1 text-body-large font-bold text-on-surface tabular-nums">
                        {q.best1RM > 0 ? `${q.best1RM} kg` : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-surface-container-lowest/45 p-3">
                      <p className="text-outline">{t('RIR moyen récent', 'Recent avg RIR')}</p>
                      <p className="mt-1 text-body-large font-bold text-on-surface tabular-nums">
                        {q.lastAvgRir !== null ? q.lastAvgRir : t('Non saisi', 'Not entered')}
                      </p>
                    </div>
                    <div className="rounded-xl bg-surface-container-lowest/45 p-3">
                      <p className="text-outline">{t('Dernière perf', 'Last performance')}</p>
                      <p className="mt-1 font-bold text-on-surface tabular-nums">
                        {q.lastTopSetLabel ?? '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-surface-container-lowest/45 p-3">
                      <p className="text-outline">{t('Volume dernier', 'Last volume')}</p>
                      <p className="mt-1 font-bold text-on-surface tabular-nums">
                        {formatFrenchNumber(q.lastVolumeKg)} kg
                      </p>
                    </div>
                  </div>
                </div>
              )
            })()}

            {exMenuTarget.subView === 'comment' && (
              <div className="bento-surface space-y-3 rounded-[22px] p-4">
                <div className="flex items-center justify-between text-body-medium font-semibold text-on-surface">
                  <span>{t('Commentaire exercice', 'Exercise comment')}</span>
                  <button
                    type="button"
                    onClick={() => setExMenuTarget(null)}
                    className="text-body-small font-semibold text-success"
                  >
                    {t('Enregistrer', 'Save')}
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={exMenuObj.note ?? ''}
                  onChange={(e) =>
                    updateActiveExerciseNote(
                      exMenuTarget.exerciseId,
                      e.target.value,
                    )
                  }
                  placeholder={t('Ex: Perfect form, réglage siège cran 4…', 'E.g. Perfect form, seat set to notch 4…')}
                  className="w-full rounded-xl border border-outline-variant/50 bg-surface-container-lowest/50 p-3 text-body-medium text-on-surface outline-none"
                  autoFocus
                />
              </div>
            )}

            {exMenuTarget.subView === 'manage' && (
              <div className="bento-surface space-y-3 rounded-[22px] p-4 text-body-small">
                <div className="flex items-center justify-between text-body-medium font-semibold text-on-surface">
                  <span>{t("Gérer l'exercice", 'Manage exercise')}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setExMenuTarget({ ...exMenuTarget, subView: 'menu' })
                    }
                    className="text-body-small text-on-surface-variant hover:text-on-surface"
                  >
                    {t('Retour', 'Back')}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const id = exMenuTarget.exerciseId
                      setExMenuTarget(null)
                      setExSearch('')
                      setPickerState({ open: true, replacingExerciseId: id })
                    }}
                    className="rounded-xl border border-outline-variant/50 bg-surface-container-lowest/45 py-2.5 font-medium text-on-surface"
                  >
                    {t("Remplacer l'exo", 'Replace exercise')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExMenuTarget(null)
                      setReorderMode(true)
                    }}
                    className="rounded-xl border border-outline-variant/50 bg-surface-container-lowest/45 py-2.5 font-medium text-on-surface"
                  >
                    {t('Réordonner (DnD)', 'Reorder (drag)')}
                  </button>
                </div>

                <label className="flex items-center justify-between rounded-xl bg-surface-container-lowest/45 px-3 py-2.5 text-on-surface-variant">
                  <span>{t('Repos spécifique (sec)', 'Specific rest (sec)')}</span>
                  <input
                    type="number"
                    placeholder={`${settings.defaultRestSeconds}`}
                    value={exMenuObj.restSecondsOverride ?? ''}
                    onChange={(e) =>
                      updateActiveExerciseRest(
                        exMenuTarget.exerciseId,
                        e.target.value
                          ? Math.max(15, parseInt(e.target.value, 10))
                          : undefined,
                      )
                    }
                    className="w-16 bg-transparent text-right font-semibold text-on-surface tabular-nums outline-none"
                  />
                </label>

                <div className="space-y-2 rounded-xl bg-surface-container-lowest/45 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-on-surface">
                      {t('Surcharge progressive', 'Progressive overload')}
                    </span>
                    <input
                      type="checkbox"
                      checked={
                        (exMenuObj.overloadOverride ?? settings.defaultOverload)
                          .enabled
                      }
                      onChange={(e) => {
                        const cur =
                          exMenuObj.overloadOverride ?? settings.defaultOverload
                        updateActiveExerciseOverload(exMenuTarget.exerciseId, {
                          ...cur,
                          enabled: e.target.checked,
                        })
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center justify-between text-on-surface-variant">
                      <span>+kg</span>
                      <input
                        type="number"
                        step="0.5"
                        value={
                          (
                            exMenuObj.overloadOverride ??
                            settings.defaultOverload
                          ).weightStepKg
                        }
                        onChange={(e) => {
                          const cur =
                            exMenuObj.overloadOverride ??
                            settings.defaultOverload
                          updateActiveExerciseOverload(
                            exMenuTarget.exerciseId,
                            {
                              ...cur,
                              weightStepKg:
                                parseFloat(e.target.value) || 2.5,
                            },
                          )
                        }}
                        className="w-12 rounded bg-surface-container-lowest/50 px-1.5 py-1 text-right text-on-surface"
                      />
                    </label>
                    <label className="flex items-center justify-between text-on-surface-variant">
                      <span>{t('Reps cible', 'Target reps')}</span>
                      <input
                        type="number"
                        value={
                          (
                            exMenuObj.overloadOverride ??
                            settings.defaultOverload
                          ).targetReps
                        }
                        onChange={(e) => {
                          const cur =
                            exMenuObj.overloadOverride ??
                            settings.defaultOverload
                          updateActiveExerciseOverload(
                            exMenuTarget.exerciseId,
                            {
                              ...cur,
                              targetReps: parseInt(e.target.value, 10) || 10,
                            },
                          )
                        }}
                        className="w-12 rounded bg-surface-container-lowest/50 px-1.5 py-1 text-right text-on-surface"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tiroir Réglages rapides de la séance */}
      <Sheet open={workoutConfigOpen} onOpenChange={setWorkoutConfigOpen}>
        <SheetHeader
          title={t('Réglages de la séance', 'Workout settings')}
          description={t('Paramètres de la séance en cours', 'Settings for the current workout')}
        />

        <div className="space-y-4 pb-6 text-body-small">
          <label className="block space-y-1">
            <span className="text-on-surface-variant">{t('Nom de la séance', 'Workout name')}</span>
            <input
              type="text"
              value={activeSession.title}
              onChange={(e) =>
                updateActiveSessionMeta({ title: e.target.value })
              }
              className="w-full rounded-2xl border border-outline-variant/50 bg-surface-container-lowest/45 px-3.5 py-2.5 text-body-medium font-semibold text-on-surface outline-none"
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-on-surface-variant">{t('Couleur attribuée au workout', 'Workout color')}</span>
            <div className="grid grid-cols-8 gap-2">
              {WORKOUT_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => updateActiveSessionMeta({ colorId: c.id })}
                  aria-label={getWorkoutColor(c.id).defaultTag}
                  className={cn(
                    'flex h-8 w-full items-center justify-center rounded-lg border',
                    activeSession.colorId === c.id
                      ? 'scale-105 border-primary ring-2 ring-outline'
                      : 'border-outline-variant opacity-75',
                  )}
                  style={{ backgroundColor: c.hex }}
                >
                  {activeSession.colorId === c.id && (
                    <Check className="h-3.5 w-3.5 text-on-primary" strokeWidth={3} />
                  )}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between rounded-2xl border border-outline-variant/50 bg-surface-container-lowest/45 px-3.5 py-2.5">
            <span className="text-on-surface-variant">{t("Date d'enregistrement", 'Log date')}</span>
            <input
              type="date"
              value={
                dateOverride || activeSession.startedAtIso.slice(0, 10)
              }
              onChange={(e) => setDateOverride(e.target.value)}
              className="bg-transparent font-semibold text-on-surface outline-none"
            />
          </label>

          <div className="flex items-center justify-between rounded-2xl border border-outline-variant/50 bg-surface-container-lowest/45 px-3.5 py-2.5">
            <span className="text-on-surface-variant">
              {t("Afficher RIR en en-tête d'exercice", 'Show RIR in exercise header')}
            </span>
            <ToggleSwitch
              checked={settings.showRirInExerciseHeader}
              ariaLabel={t("Afficher RIR en en-tête d'exercice", 'Show RIR in exercise header')}
              onChange={(checked) =>
                updateSettings({ showRirInExerciseHeader: checked })
              }
            />
          </div>

          <Button
            variant="success"
            size="sm"
            fullWidth
            onClick={() => {
              const createdTpl = saveActiveSessionAsTemplate()
              if (createdTpl) {
                toast.success(
                  t(
                    `Modèle « ${createdTpl.name} » enregistré dans Mes workouts`,
                    `Template "${createdTpl.name}" saved to My workouts`,
                  ),
                )
                setWorkoutConfigOpen(false)
              } else {
                toast.error(t('Ajoute au moins un exercice pour créer un modèle', 'Add at least one exercise to create a template'))
              }
            }}
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            {t('Enregistrer ce workout comme modèle', 'Save this workout as a template')}
          </Button>

          <Button
            variant="tonal"
            size="sm"
            fullWidth
            onClick={() => {
              setWorkoutConfigOpen(false)
              setActiveSessionOpen(false)
              onOpenGlobalSettings()
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('Ouvrir les paramètres globaux', 'Open global settings')}
          </Button>
        </div>
      </Sheet>

      {/* Sélecteur d'exercice (Ajout / Remplacement) */}
      <Sheet
        open={pickerState.open}
        onOpenChange={(open) => setPickerState({ open })}
        maxHeight="min(82dvh,calc(100% - 3.25rem))"
      >
        <SheetHeader
          title={
            pickerState.replacingExerciseId
              ? t('Remplacer par…', 'Replace with…')
              : t('Ajouter un exercice', 'Add an exercise')
          }
          description={t('Rechercher un exercice du catalogue', 'Search the exercise catalog')}
        />

        <SearchField
          value={exSearch}
          onChange={setExSearch}
          placeholder={t('Rechercher…', 'Search…')}
          autoFocus
          className="mb-3"
        />

        <div className="no-scrollbar m3-list flex-1 overflow-y-auto rounded-[24px] pb-4">
          {filteredCatalog.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => {
                if (pickerState.replacingExerciseId) {
                  replaceActiveExercise(
                    pickerState.replacingExerciseId,
                    ex.id,
                  )
                } else {
                  addExerciseToActiveSession(ex.id)
                }
                setPickerState({ open: false })
              }}
              className="state-layer flex min-h-16 w-full shrink-0 items-center justify-between gap-3 px-4 py-2 text-left"
            >
              <span className="min-w-0">
                <span className="block truncate text-body-large text-on-surface">{ex.name}</span>
                <span className="block truncate text-body-medium text-on-surface-variant">
                  {ex.primaryMuscles.map((m) => getMuscleLabel(m)).join(', ')}
                </span>
              </span>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
                <Plus className="h-5 w-5" />
              </span>
            </button>
          ))}
        </div>
      </Sheet>

      {/* Calculateur de disques branché sur la série */}
      {plateCalcTarget && (
        <PlateCalculatorDrawer
          open={plateCalcTarget.open}
          onOpenChange={(open) =>
            setPlateCalcTarget((prev) => (prev ? { ...prev, open } : null))
          }
          initialWeightKg={plateCalcTarget.weightKg}
          onApplyWeight={(nextKg) =>
            updateActiveSet(plateCalcTarget.exerciseId, plateCalcTarget.setId, {
              weightKg: nextKg,
            })
          }
        />
      )}
    </div>
  )
}
