import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  BarChart2,
  BookmarkPlus,
  Check,
  ChevronDown,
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
  Search,
  Settings,
  Star,
  TrendingUp,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Drawer } from 'vaul'
import { AppDrawerPortal } from '@/components/layout/AppDrawerPortal'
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

  const completeSession = (saveAsTemplate = false) => {
    // Date changée à la main : on garde l'heure réelle de début de séance
    const startTime = activeSession.startedAtIso.slice(10) || 'T12:00:00'
    const overrideIso =
      dateOverride && dateOverride !== activeSession.startedAtIso.slice(0, 10)
        ? `${dateOverride}${startTime}`
        : undefined
    const created = finishActiveSession(overrideIso, saveAsTemplate)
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

  const handleFinish = () => {
    if (isEditing) {
      completeSession(false)
      return
    }
    const hasCompletedSet = activeSession.entries.some((e) =>
      e.sets.some((s) => s.completed && s.reps > 0),
    )
    if (!hasCompletedSet) {
      toast.error(t('Coche au moins une série avec des reps pour enregistrer', 'Check at least one set with reps to save'))
      return
    }
    if (!activeSession.templateId) {
      setSaveAsTplOnFinish(false)
      setFinishModalOpen(true)
      return
    }
    completeSession(false)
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
      <BentoBox span={2} className="overflow-hidden p-0">
        {/* En-tête de l'exercice façon StrengthLog */}
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] bg-white/[0.025] px-3.5 py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {reorderMode && dragHandle}
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <p className="truncate text-[14.5px] font-semibold text-white">
                {def.name}
              </p>
              {settings.showRirInExerciseHeader &&
                quick.lastAvgRir !== null && (
                  <span className="shrink-0 rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-semibold text-zinc-300 tabular-nums">
                    RIR {quick.lastAvgRir}
                  </span>
                )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() =>
                setInfoExId((prev) =>
                  prev === entry.exerciseId ? null : entry.exerciseId,
                )
              }
              aria-label={t('Infos muscles', 'Muscle info')}
              className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 hover:text-white"
            >
              <HelpCircle className="h-[15px] w-[15px]" />
            </button>
            <button
              type="button"
              onClick={() =>
                setExMenuTarget({
                  exerciseId: entry.exerciseId,
                  subView: 'menu',
                })
              }
              aria-label={t('Menu exercice', 'Exercise menu')}
              className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 hover:text-white"
            >
              <MoreVertical className="h-[15px] w-[15px]" />
            </button>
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
            className="flex w-full items-center gap-1.5 border-b border-white/[0.05] px-3.5 py-1.5 text-left text-[11.5px] text-zinc-400 hover:text-zinc-200"
          >
            <MessageSquare className="h-3 w-3 shrink-0 text-zinc-500" />
            <span className="truncate">{entry.note}</span>
          </button>
        )}

        {/* Infos muscles dépliables */}
        {infoExId === entry.exerciseId && (
          <div className="border-b border-white/[0.05] bg-black/35 px-3.5 py-2 text-[11.5px] text-zinc-400">
            <span className="font-semibold text-zinc-200">
              {t('Muscles : ', 'Muscles: ')}
            </span>
            {def.primaryMuscles.map((m) => getMuscleLabel(m, lang)).join(', ')}
            {quick.lastTopSetLabel && (
              <span className="block pt-0.5 text-[11px] text-zinc-500">
                {t('Dernière perf : ', 'Last best: ')}
                {quick.lastTopSetLabel} ({quick.lastSessionDateLabel})
              </span>
            )}
          </div>
        )}

        {/* Suggestion de surcharge progressive */}
        {overload && (
          <div className="flex items-center justify-between border-b border-emerald-500/15 bg-emerald-500/[0.06] px-3.5 py-1.5 text-[11px] text-emerald-300">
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
            className="flex items-center gap-1.5 text-[12px] font-medium text-zinc-300 hover:text-white active:opacity-75"
          >
            <Plus className="h-3.5 w-3.5 text-zinc-400" />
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
            className="text-[11px] text-zinc-500 hover:text-zinc-300"
          >
            {t('+ Rampe auto', '+ Auto ramp')}
          </button>
        </div>

        {/* Lignes de séries fines et aérées façon StrengthLog */}
        <div className="divide-y divide-white/[0.05] border-y border-white/[0.06]">
          {entry.sets.map((s) => {
            const type: SetType = s.setType ?? (s.isWarmup ? 'warmup' : 'working')
            if (type === 'working') workingNum += 1

            return (
              <div
                key={s.id}
                className={cn(
                  'px-3.5 py-[7px] transition-colors',
                  s.completed && 'bg-emerald-500/[0.07]',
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
                    aria-label={
                      s.completed ? t('Décocher la série', 'Uncheck set') : t('Valider la série', 'Complete set')
                    }
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold transition-all active:scale-90',
                      s.completed
                        ? 'border-emerald-400 bg-emerald-400 text-black'
                        : type === 'warmup'
                          ? 'border-white/25 bg-white/[0.06] text-zinc-300'
                          : type === 'dropset'
                            ? 'border-amber-400/40 bg-amber-400/15 text-amber-300'
                            : 'border-white/20 bg-white/[0.03] text-zinc-200',
                    )}
                  >
                    {s.completed ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                    ) : type === 'warmup' ? (
                      'W'
                    ) : type === 'dropset' ? (
                      <Flame className="h-3 w-3" />
                    ) : (
                      workingNum
                    )}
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
                        className="w-12 bg-transparent text-right text-[14px] font-semibold text-white tabular-nums outline-none"
                      />
                      <span className="text-[11px] text-zinc-400">kg</span>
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
                        className="w-9 bg-transparent text-right text-[14px] font-semibold text-white tabular-nums outline-none"
                      />
                      <span className="text-[11px] text-zinc-400">reps</span>
                    </div>
                  </div>

                  {/* Raccourci discret disques + Menu série ⋮ */}
                  <div className="flex shrink-0 items-center gap-0.5">
                    {settings.showPlateCalculatorOnSets && (
                      <button
                        type="button"
                        onClick={() =>
                          setPlateCalcTarget({
                            open: true,
                            exerciseId: entry.exerciseId,
                            setId: s.id,
                            weightKg: s.weightKg,
                          })
                        }
                        aria-label={t('Calculateur de disques', 'Plate calculator')}
                        className="flex h-6 w-6 items-center justify-center rounded-full text-zinc-500 hover:text-white"
                      >
                        <Disc className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setSetMenuTarget({
                          exerciseId: entry.exerciseId,
                          setId: s.id,
                          subView: 'menu',
                        })
                      }
                      aria-label={t('Options de la série', 'Set options')}
                      className="flex h-6 w-6 items-center justify-center rounded-full text-zinc-500 hover:text-white"
                    >
                      <MoreVertical className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {s.note?.trim() && (
                  <p className="mt-1 flex items-center gap-1.5 pl-9 text-[11px] text-zinc-400">
                    <MessageSquare className="h-3 w-3 shrink-0 text-zinc-500" />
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
            className="flex items-center gap-1.5 text-[12px] font-medium text-zinc-300 hover:text-white active:opacity-75"
          >
            <Plus className="h-3.5 w-3.5 text-zinc-400" />
            {t('Série', 'Set')}
          </button>
          {settings.showExerciseSummaryInWorkout && entry.sets.length > 0 && (
            <span className="text-[11px] text-zinc-500 tabular-nums">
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
      {/* Top Bar monochrome façon StrengthLog */}
      <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-2 border-b border-white/[0.06] bg-black/95 px-4 py-2.5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setCancelConfirm(true)}
            aria-label={t('Annuler la séance', 'Cancel workout')}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-[#16161a] text-zinc-300 active:scale-90"
          >
            <X className="h-4 w-4" strokeWidth={2.4} />
          </button>

          <button
            type="button"
            onClick={() => setActiveSessionOpen(false)}
            aria-label={t('Réduire la séance', 'Minimize workout')}
            className="min-w-0 text-left"
          >
            <div className="flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                style={{ backgroundColor: colorMeta.hex }}
              />
              <p className="truncate text-[13px] font-medium text-zinc-300">
                {activeSession.title}
              </p>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
            </div>
            <div className="flex items-center gap-2">
              {isEditing ? (
                <p className="text-[15px] font-bold text-amber-300">
                  {t('Modification', 'Editing')}
                </p>
              ) : (
                <p className="text-[15px] font-bold text-white tabular-nums">
                  {formatHHMMSS(activeSession.elapsedSeconds)}
                </p>
              )}
              {!isEditing && estFinishLabel && (
                <span className="text-[11px] font-medium text-zinc-500 tabular-nums">
                  · {t('Fin', 'End')} ~{estFinishLabel}
                </span>
              )}
            </div>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            hidden={isEditing}
            onClick={() =>
              updateActiveSessionMeta({ paused: !activeSession.paused })
            }
            aria-label={activeSession.paused ? t('Reprendre', 'Resume') : 'Pause'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-[#16161a] text-white active:scale-90"
          >
            {activeSession.paused ? (
              <Play className="h-4 w-4 fill-white" />
            ) : (
              <Pause className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setWorkoutConfigOpen(true)}
            aria-label={t('Réglages séance', 'Workout settings')}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-[#16161a] text-white active:scale-90"
          >
            <Settings className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleFinish}
            aria-label={
              isEditing
                ? t('Enregistrer les modifications', 'Save changes')
                : t('Terminer la séance', 'Finish workout')
            }
            className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 active:scale-90"
          >
            <Check className="h-4 w-4" strokeWidth={2.8} />
          </button>
        </div>
      </header>

      {isEditing && (
        <BentoBox span={2} className="space-y-px overflow-hidden p-0 text-[13px]">
          <label className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-zinc-400">{t('Date & heure', 'Date & time')}</span>
            <input
              type="datetime-local"
              value={toDateTimeInputValue(activeSession.startedAtIso)}
              max={toDateTimeInputValue(toLocalIso(new Date()))}
              onChange={(e) => {
                if (!e.target.value) return
                updateActiveSessionMeta({ startedAtIso: `${e.target.value}:00` })
              }}
              className="bg-transparent text-right font-semibold text-white outline-none [color-scheme:dark]"
            />
          </label>
          <label className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-4 py-3">
            <span className="text-zinc-400">{t('Durée', 'Duration')}</span>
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
                className="w-14 bg-transparent text-right font-semibold text-white tabular-nums outline-none"
              />
              <span className="text-zinc-500">min</span>
            </span>
          </label>
          <p className="border-t border-white/[0.06] px-4 py-2.5 text-[11px] text-zinc-500">
            {t(
              'Corrige charges, reps, séries ou exercices puis valide avec ✓. Toute série avec des reps est enregistrée.',
              'Fix weights, reps, sets or exercises then save with ✓. Every set with reps is kept.',
            )}
          </p>
        </BentoBox>
      )}

      {reorderMode && (
        <div className="flex items-center justify-between rounded-2xl border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs text-zinc-200">
          <span>{t('Glisse les poignées pour réordonner', 'Drag the handles to reorder')}</span>
          <button
            type="button"
            onClick={() => setReorderMode(false)}
            className="font-bold text-white"
          >
            {t('Terminé', 'Done')}
          </button>
        </div>
      )}

      {/* Liste des exercices */}
      {activeSession.entries.length === 0 ? (
        <BentoBox span={2} className="p-6 text-center text-sm text-zinc-500">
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
        className="flex w-full items-center justify-center gap-2 rounded-[22px] border border-dashed border-white/15 py-3.5 text-sm font-semibold text-zinc-300 hover:text-white active:scale-[0.99]"
      >
        <Plus className="h-4 w-4" />
        {t('Ajouter un exercice', 'Add exercise')}
      </button>

      {/* Confirmation annuler séance */}
      {cancelConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm">
          <div className="bento-surface w-full max-w-sm space-y-4 rounded-[26px] p-5">
            <p className="text-[16px] font-bold text-white">
              {isEditing
                ? t('Annuler les modifications ?', 'Discard changes?')
                : t('Abandonner cette séance ?', 'Discard this workout?')}
            </p>
            <p className="text-xs text-zinc-400">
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
              <button
                type="button"
                onClick={() => setCancelConfirm(false)}
                className="h-11 rounded-full bg-white/[0.08] text-xs font-semibold text-white"
              >
                {t('Continuer', 'Continue')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCancelConfirm(false)
                  cancelActiveSession()
                }}
                className="h-11 rounded-full bg-rose-500 text-xs font-semibold text-white"
              >
                {isEditing ? t('Annuler', 'Discard') : t('Abandonner', 'Discard')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation fin de séance libre + choix couleur si enregistrée en modèle */}
      {finishModalOpen && (
        <div
          onClick={() => setFinishModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bento-surface w-full max-w-sm space-y-4 rounded-[26px] p-5 text-xs"
          >
            <div className="flex items-center justify-between">
              <p className="text-[16px] font-bold text-white">
                {t('Enregistrer la séance', 'Save workout')}
              </p>
              <button
                type="button"
                onClick={() => setFinishModalOpen(false)}
                aria-label={t('Fermer', 'Close')}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.06] text-zinc-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="block space-y-1">
              <span className="text-zinc-400">{t('Nom', 'Name')}</span>
              <input
                type="text"
                value={activeSession.title}
                onChange={(e) =>
                  updateActiveSessionMeta({ title: e.target.value })
                }
                className="w-full rounded-2xl border border-white/[0.08] bg-black/45 px-3 py-2 text-sm font-semibold text-white outline-none"
              />
            </label>

            <div className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-black/45 px-3 py-2.5">
              <div>
                <p className="font-semibold text-white">
                  {t('Enregistrer en tant que modèle', 'Save as template')}
                </p>
                <p className="text-[11px] text-zinc-500">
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
                <span className="text-zinc-400">{t('Couleur du modèle', 'Template color')}</span>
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
                          ? 'scale-105 border-white ring-2 ring-white/25'
                          : 'border-white/10 opacity-75',
                      )}
                      style={{ backgroundColor: c.hex }}
                    >
                      {activeSession.colorId === c.id && (
                        <Check
                          className="h-3.5 w-3.5 text-black"
                          strokeWidth={3}
                        />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setFinishModalOpen(false)}
                className="h-11 rounded-full bg-white/[0.08] font-semibold text-white"
              >
                {t('Continuer', 'Continue')}
              </button>
              <button
                type="button"
                onClick={() => completeSession(saveAsTplOnFinish)}
                className="h-11 rounded-full bg-emerald-400 font-bold text-black"
              >
                {t('Enregistrer', 'Save')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Menu contextuel Série ⋮ (pasted-image-15-01-28 & 15-01-29) */}
      {setMenuTarget && setMenuData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-md"
          onClick={() => setSetMenuTarget(null)}
        >
          <div
            className="w-full max-w-sm space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Ligne de série mise en avant */}
            <div className="bento-surface flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-semibold text-white tabular-nums">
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
              <div className="bento-surface divide-y divide-white/[0.06] overflow-hidden rounded-[22px]">
                <button
                  type="button"
                  onClick={() =>
                    setSetMenuTarget({ ...setMenuTarget, subView: 'quick-stats' })
                  }
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-white hover:bg-white/[0.04]"
                >
                  <BarChart2 className="h-4 w-4 text-zinc-300" />
                  {t('Quick stats & RIR', 'Quick stats & RIR')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSetMenuTarget({ ...setMenuTarget, subView: 'set-type' })
                  }
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-white hover:bg-white/[0.04]"
                >
                  <RefreshCw className="h-4 w-4 text-zinc-300" />
                  {t('Type de série', 'Set type')}
                </button>
                <button
                  type="button"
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
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-white hover:bg-white/[0.04]"
                >
                  <Disc className="h-4 w-4 text-zinc-300" />
                  {t('Calculateur de disques', 'Plate calculator')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSetMenuTarget({ ...setMenuTarget, subView: 'note' })
                  }
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-white hover:bg-white/[0.04]"
                >
                  <Pencil className="h-4 w-4 text-zinc-300" />
                  {t('Note sur la série', 'Set note')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    removeActiveSet(setMenuTarget.exerciseId, setMenuTarget.setId)
                    setSetMenuTarget(null)
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-rose-400 hover:bg-white/[0.04]"
                >
                  <X className="h-4 w-4" />
                  {t('Supprimer la série', 'Delete set')}
                </button>
              </div>
            )}

            {setMenuTarget.subView === 'set-type' && (
              <div className="bento-surface space-y-3 rounded-[22px] p-4">
                <div className="flex items-center justify-between text-sm font-semibold text-white">
                  <span>{t('Type de série', 'Set type')}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSetMenuTarget({ ...setMenuTarget, subView: 'menu' })
                    }
                    className="text-xs text-zinc-400 hover:text-white"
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
                <p className="text-[11px] text-zinc-400">
                  {t(
                    "Les séries d'échauffement restent prises en compte dans tes PRs personnels.",
                    'Warm-up sets still count toward your personal PRs.',
                  )}
                </p>
              </div>
            )}

            {setMenuTarget.subView === 'quick-stats' && (
              <div className="bento-surface space-y-3 rounded-[22px] p-4">
                <div className="flex items-center justify-between text-sm font-semibold text-white">
                  <span>Quick stats & RIR</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSetMenuTarget({ ...setMenuTarget, subView: 'menu' })
                    }
                    className="text-xs text-zinc-400 hover:text-white"
                  >
                    {t('Retour', 'Back')}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-black/45 p-3">
                    <p className="text-zinc-500">{t('1RM estimé (série)', 'Estimated 1RM (set)')}</p>
                    <p className="mt-1 text-base font-bold text-white tabular-nums">
                      {estimateOneRepMax(
                        setMenuData.setObj.weightKg,
                        setMenuData.setObj.reps,
                      )}{' '}
                      kg
                    </p>
                  </div>
                  <div className="rounded-xl bg-black/45 p-3">
                    <p className="text-zinc-500">{t('Tonnage série', 'Set tonnage')}</p>
                    <p className="mt-1 text-base font-bold text-white tabular-nums">
                      {formatFrenchNumber(
                        setMenuData.setObj.weightKg * setMenuData.setObj.reps,
                      )}{' '}
                      kg
                    </p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs text-zinc-400">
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
                          'rounded-xl py-2 text-xs font-bold tabular-nums',
                          setMenuData.setObj.rir === rirVal
                            ? 'bg-white text-black'
                            : 'bg-black/50 text-zinc-300',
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
                <div className="flex items-center justify-between text-sm font-semibold text-white">
                  <span>{t('Note sur la série', 'Set note')}</span>
                  <button
                    type="button"
                    onClick={() => setSetMenuTarget(null)}
                    className="text-xs font-semibold text-emerald-400"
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
                  className="w-full rounded-xl border border-white/[0.08] bg-black/50 px-3 py-2.5 text-sm text-white outline-none"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-md"
          onClick={() => setExMenuTarget(null)}
        >
          <div
            className="w-full max-w-sm space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bento-surface rounded-2xl px-4 py-3 text-[15px] font-bold text-white">
              {getExerciseById(exMenuTarget.exerciseId)?.name}
            </div>

            {exMenuTarget.subView === 'menu' && (
              <div className="bento-surface divide-y divide-white/[0.06] overflow-hidden rounded-[22px]">
                <button
                  type="button"
                  onClick={() =>
                    setExMenuTarget({ ...exMenuTarget, subView: 'quick-stats' })
                  }
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-white hover:bg-white/[0.04]"
                >
                  <BarChart2 className="h-4 w-4 text-zinc-300" />
                  {t('Quick stats (RIR & e1RM)', 'Quick stats (RIR & e1RM)')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = exMenuTarget.exerciseId
                    setExMenuTarget(null)
                    setInspectExercise({ exerciseId: id, tab: 'records' })
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-white hover:bg-white/[0.04]"
                >
                  <Star className="h-4 w-4 text-zinc-300" />
                  Records
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = exMenuTarget.exerciseId
                    setExMenuTarget(null)
                    setInspectExercise({ exerciseId: id, tab: 'history' })
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-white hover:bg-white/[0.04]"
                >
                  <History className="h-4 w-4 text-zinc-300" />
                  {t('Historique', 'History')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setExMenuTarget({ ...exMenuTarget, subView: 'manage' })
                  }
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-white hover:bg-white/[0.04]"
                >
                  <Pencil className="h-4 w-4 text-zinc-300" />
                  {t("Gérer l'exercice", 'Manage exercise')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setExMenuTarget({ ...exMenuTarget, subView: 'comment' })
                  }
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-white hover:bg-white/[0.04]"
                >
                  <MessageSquare className="h-4 w-4 text-zinc-300" />
                  {t('Commentaire', 'Comment')}
                </button>
                {(() => {
                  const at = activeSession.entries.findIndex(
                    (e) => e.exerciseId === exMenuTarget.exerciseId,
                  )
                  const canLink = at >= 0 && at < activeSession.entries.length - 1
                  const inGroup = Boolean(exMenuObj.supersetId)
                  return (
                    <>
                      {canLink && (
                        <button
                          type="button"
                          onClick={() => {
                            linkActiveExerciseWithNext(exMenuTarget.exerciseId)
                            setExMenuTarget(null)
                          }}
                          className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-white hover:bg-white/[0.04]"
                        >
                          <Link2 className="h-4 w-4 text-zinc-300" />
                          {t(
                            'Créer un superset avec l’exercice suivant',
                            'Create a superset with the next exercise',
                          )}
                        </button>
                      )}
                      {inGroup && (
                        <button
                          type="button"
                          onClick={() => {
                            unlinkActiveExercise(exMenuTarget.exerciseId)
                            setExMenuTarget(null)
                          }}
                          className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-white hover:bg-white/[0.04]"
                        >
                          <Unlink className="h-4 w-4 text-zinc-300" />
                          {t('Retirer du superset', 'Remove from superset')}
                        </button>
                      )}
                    </>
                  )
                })()}
                <button
                  type="button"
                  onClick={() => {
                    removeActiveExercise(exMenuTarget.exerciseId)
                    setExMenuTarget(null)
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium text-rose-400 hover:bg-white/[0.04]"
                >
                  <X className="h-4 w-4" />
                  {t('Supprimer', 'Delete')}
                </button>
              </div>
            )}

            {exMenuTarget.subView === 'quick-stats' && (() => {
              const q = computeQuickExerciseStats(logs, exMenuTarget.exerciseId)
              return (
                <div className="bento-surface space-y-3 rounded-[22px] p-4">
                  <div className="flex items-center justify-between text-sm font-semibold text-white">
                    <span>Quick stats</span>
                    <button
                      type="button"
                      onClick={() =>
                        setExMenuTarget({ ...exMenuTarget, subView: 'menu' })
                      }
                      className="text-xs text-zinc-400 hover:text-white"
                    >
                      {t('Retour', 'Back')}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl bg-black/45 p-3">
                      <p className="text-zinc-500">{t('1RM estimé', 'Estimated 1RM')}</p>
                      <p className="mt-1 text-base font-bold text-white tabular-nums">
                        {q.best1RM > 0 ? `${q.best1RM} kg` : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-black/45 p-3">
                      <p className="text-zinc-500">{t('RIR moyen récent', 'Recent avg RIR')}</p>
                      <p className="mt-1 text-base font-bold text-white tabular-nums">
                        {q.lastAvgRir !== null ? q.lastAvgRir : t('Non saisi', 'Not entered')}
                      </p>
                    </div>
                    <div className="rounded-xl bg-black/45 p-3">
                      <p className="text-zinc-500">{t('Dernière perf', 'Last performance')}</p>
                      <p className="mt-1 font-bold text-white tabular-nums">
                        {q.lastTopSetLabel ?? '—'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-black/45 p-3">
                      <p className="text-zinc-500">{t('Volume dernier', 'Last volume')}</p>
                      <p className="mt-1 font-bold text-white tabular-nums">
                        {formatFrenchNumber(q.lastVolumeKg)} kg
                      </p>
                    </div>
                  </div>
                </div>
              )
            })()}

            {exMenuTarget.subView === 'comment' && (
              <div className="bento-surface space-y-3 rounded-[22px] p-4">
                <div className="flex items-center justify-between text-sm font-semibold text-white">
                  <span>{t('Commentaire exercice', 'Exercise comment')}</span>
                  <button
                    type="button"
                    onClick={() => setExMenuTarget(null)}
                    className="text-xs font-semibold text-emerald-400"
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
                  className="w-full rounded-xl border border-white/[0.08] bg-black/50 p-3 text-sm text-white outline-none"
                  autoFocus
                />
              </div>
            )}

            {exMenuTarget.subView === 'manage' && (
              <div className="bento-surface space-y-3 rounded-[22px] p-4 text-xs">
                <div className="flex items-center justify-between text-sm font-semibold text-white">
                  <span>{t("Gérer l'exercice", 'Manage exercise')}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setExMenuTarget({ ...exMenuTarget, subView: 'menu' })
                    }
                    className="text-xs text-zinc-400 hover:text-white"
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
                    className="rounded-xl border border-white/[0.08] bg-black/45 py-2.5 font-medium text-white"
                  >
                    {t("Remplacer l'exo", 'Replace exercise')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExMenuTarget(null)
                      setReorderMode(true)
                    }}
                    className="rounded-xl border border-white/[0.08] bg-black/45 py-2.5 font-medium text-white"
                  >
                    {t('Réordonner (DnD)', 'Reorder (drag)')}
                  </button>
                </div>

                <label className="flex items-center justify-between rounded-xl bg-black/45 px-3 py-2.5 text-zinc-300">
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
                    className="w-16 bg-transparent text-right font-semibold text-white tabular-nums outline-none"
                  />
                </label>

                <div className="space-y-2 rounded-xl bg-black/45 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-white">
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
                    <label className="flex items-center justify-between text-zinc-400">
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
                        className="w-12 rounded bg-black/50 px-1.5 py-1 text-right text-white"
                      />
                    </label>
                    <label className="flex items-center justify-between text-zinc-400">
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
                        className="w-12 rounded bg-black/50 px-1.5 py-1 text-right text-white"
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
      <Drawer.Root open={workoutConfigOpen} onOpenChange={setWorkoutConfigOpen}>
        <AppDrawerPortal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-w-md flex-col rounded-t-[30px] border-t border-white/10 bg-[#0d0d10] px-4 pt-3 pb-safe outline-none">
            <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-white/20" />
            <div className="mb-3 flex items-center justify-between">
              <Drawer.Title className="text-[17px] font-bold text-white">
                {t('Réglages de la séance', 'Workout settings')}
              </Drawer.Title>
              <button
                type="button"
                onClick={() => setWorkoutConfigOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-zinc-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <Drawer.Description className="sr-only">
              {t('Paramètres de la séance en cours', 'Settings for the current workout')}
            </Drawer.Description>

            <div className="space-y-4 pb-6 text-xs">
              <label className="block space-y-1">
                <span className="text-zinc-400">{t('Nom de la séance', 'Workout name')}</span>
                <input
                  type="text"
                  value={activeSession.title}
                  onChange={(e) =>
                    updateActiveSessionMeta({ title: e.target.value })
                  }
                  className="w-full rounded-2xl border border-white/[0.08] bg-black/45 px-3.5 py-2.5 text-sm font-semibold text-white outline-none"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-zinc-400">{t('Couleur attribuée au workout', 'Workout color')}</span>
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
                          ? 'scale-105 border-white ring-2 ring-white/25'
                          : 'border-white/10 opacity-75',
                      )}
                      style={{ backgroundColor: c.hex }}
                    >
                      {activeSession.colorId === c.id && (
                        <Check className="h-3.5 w-3.5 text-black" strokeWidth={3} />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-black/45 px-3.5 py-2.5">
                <span className="text-zinc-300">{t("Date d'enregistrement", 'Log date')}</span>
                <input
                  type="date"
                  value={
                    dateOverride || activeSession.startedAtIso.slice(0, 10)
                  }
                  onChange={(e) => setDateOverride(e.target.value)}
                  className="bg-transparent font-semibold text-white outline-none"
                />
              </label>

              <div className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-black/45 px-3.5 py-2.5">
                <span className="text-zinc-300">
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

              <button
                type="button"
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
                className="flex w-full items-center justify-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/15 py-3 text-xs font-semibold text-emerald-300 active:scale-[0.98]"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                {t('Enregistrer ce workout comme modèle', 'Save this workout as a template')}
              </button>

              <button
                type="button"
                onClick={() => {
                  setWorkoutConfigOpen(false)
                  setActiveSessionOpen(false)
                  onOpenGlobalSettings()
                }}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] py-3 text-xs font-semibold text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {t('Ouvrir les paramètres globaux', 'Open global settings')}
              </button>
            </div>
          </Drawer.Content>
        </AppDrawerPortal>
      </Drawer.Root>

      {/* Sélecteur d'exercice (Ajout / Remplacement) */}
      <Drawer.Root
        open={pickerState.open}
        onOpenChange={(open) => setPickerState({ open })}
      >
        <AppDrawerPortal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[min(82dvh,calc(100%-3.25rem))] max-w-md flex-col rounded-t-[30px] border-t border-white/10 bg-[#0d0d10] px-4 pt-3 pb-safe outline-none">
            <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-white/20" />
            <div className="mb-3 flex items-center justify-between">
              <Drawer.Title className="text-[17px] font-bold text-white">
                {pickerState.replacingExerciseId
                  ? t('Remplacer par…', 'Replace with…')
                  : t('Ajouter un exercice', 'Add an exercise')}
              </Drawer.Title>
              <button
                type="button"
                onClick={() => setPickerState({ open: false })}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-zinc-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <Drawer.Description className="sr-only">
              {t('Rechercher un exercice du catalogue', 'Search the exercise catalog')}
            </Drawer.Description>

            <div className="bento-surface mb-3 flex items-center gap-2 rounded-full px-3.5 py-2">
              <Search className="h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={exSearch}
                onChange={(e) => setExSearch(e.target.value)}
                placeholder={t('Rechercher…', 'Search…')}
                className="w-full bg-transparent text-sm text-white outline-none"
                autoFocus
              />
            </div>

            <div className="no-scrollbar flex-1 space-y-1.5 overflow-y-auto pb-4">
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
                  className="flex w-full items-center justify-between rounded-2xl border border-white/[0.06] bg-black/40 px-3.5 py-2.5 text-left text-xs text-white hover:bg-white/[0.06]"
                >
                  <span>{ex.name}</span>
                  <Plus className="h-4 w-4 text-zinc-400" />
                </button>
              ))}
            </div>
          </Drawer.Content>
        </AppDrawerPortal>
      </Drawer.Root>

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
