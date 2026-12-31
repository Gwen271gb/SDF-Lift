import { useKeypadState } from '../../../../src/lib/setKeypad'
import { SetValueInput } from '../../../../src/components/ui/SetValueInput'
import { lazy, useMemo, useState } from 'react'
import {
  ArrowLeft,
  BarChart2,
  BookmarkPlus,
  Check,
  CheckCheck,
  ChevronDown,
  Disc,
  Flame,
  HelpCircle,
  History,
  Link2,
  Unlink,
  MessageSquare,
  Pin,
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
import { noteCopyTargets } from '../../../../src/lib/setNotes'
import { useSessionElapsed, useTick, type SessionClock } from '../../../../src/lib/liveClock'
import { useScreenAwake } from '../../../../src/lib/screenAwake'
import { PlateCalculatorDrawer } from '@/components/tools/PlateCalculatorDrawer'
import { BentoBox } from '@/components/ui/BentoBox'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SortableList } from '@/components/ui/SortableList'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { useOverlayDismiss } from '@/components/ui/useOverlayDismiss'
import {
  getAllExercises,
  getExerciseById,
  getMuscleLabel,
  matchesExerciseQuery,
} from '@/data/exerciseCatalog'
import { useI18n } from '@/lib/i18n'
import { GrowingList } from '../../../../src/lib/growingList'
import { SupersetGroup } from '@/components/workout/SupersetGroup'
import { groupSupersetBlocks, nextInGroupIndex } from '@/lib/superset'
import { getWorkoutColor, WORKOUT_COLORS } from '@/data/workoutColors'
import type { ExerciseDetailTab } from '@/features/stats/ExerciseDetailView'
import {
  computeQuickExerciseStats,
  computeWorkoutHighlights,
  estimateOneRepMax,
} from '@/lib/statsEngine'
import { computeOverloadSuggestion } from '@/lib/workoutTools'
import { cn, formatFrenchNumber } from '@/lib/utils'
import { useAppData, type FinishSessionOptions } from '@/store/AppDataContext'
import { FinishWorkoutView } from './FinishWorkoutView'
import type { ActiveExerciseDraft, SetType } from '@/types/workout'
import { Sheet, SheetHeader } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { MenuItem } from '@/components/ui/MenuItem'
import { SearchField } from '@/components/ui/SearchField'
import { NumberInput } from '../../../../src/components/ui/NumberInput'
import { PR_CANDIDATE_TEXT, PrRecordLine, PrSetBadge, PrWeightCell } from '@/components/workout/LivePr'
import { livePrDisplay, livePrState, priorBest, type PrBest } from '../../../../src/lib/livePr'

// Loaded on demand (it brings the charts); the app preloads it just after startup.
const ExerciseDetailView = lazy(() =>
  import('@/features/stats/ExerciseDetailView').then((m) => ({ default: m.ExerciseDetailView })),
)

function formatHHMMSS(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

/** Only this text follows the clock, not the whole screen. */
function WorkoutClock({ session }: { session: SessionClock }) {
  return <>{formatHHMMSS(useSessionElapsed(session))}</>
}

/** Estimated end time, kept up to date while the screen stays open. */
function EstimatedEnd({ secondsLeft }: { secondsLeft: number }) {
  const { locale } = useI18n()
  useTick(true, 0)
  return (
    <>
      {new Date(Date.now() + secondsLeft * 1000).toLocaleTimeString(locale, {
        hour: '2-digit',
        minute: '2-digit',
      })}
    </>
  )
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
  } = useAppData()

  const [reorderMode, setReorderMode] = useState(false)
  const [workoutConfigOpen, setWorkoutConfigOpen] = useState(false)
  const [cancelConfirm, setCancelConfirm] = useState(false)
  // Full page shown by ✓: start / end, name, comment, check-in sliders.
  const [finishPageOpen, setFinishPageOpen] = useState(false)
  // Fin de séance avec des séries non cochées : on demande quoi en faire
  const [uncheckedPromptOpen, setUncheckedPromptOpen] = useState(false)
  const [includeUncheckedOnFinish, setIncludeUncheckedOnFinish] = useState(false)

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

  useOverlayDismiss(cancelConfirm, () => setCancelConfirm(false))
  useOverlayDismiss(uncheckedPromptOpen, () => setUncheckedPromptOpen(false))
  useOverlayDismiss(Boolean(setMenuTarget), () =>
    setSetMenuTarget((cur) => (cur && cur.subView !== 'menu' && cur.subView !== 'note' ? { ...cur, subView: 'menu' } : null)),
  )
  useOverlayDismiss(Boolean(exMenuTarget), () =>
    setExMenuTarget((cur) => (cur && cur.subView !== 'menu' ? { ...cur, subView: 'menu' } : null)),
  )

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
  // Room under the sets while the in-app keypad covers the bottom of the screen.
  const keypadTarget = useKeypadState().target
  const typing = Boolean(keypadTarget)
  const allExercises = useMemo(() => getAllExercises(), [lang])
  const filteredCatalog = useMemo(() => {
    return allExercises.filter((ex) => matchesExerciseQuery(ex, exSearch))
  }, [allExercises, exSearch])

  useScreenAwake(settings.keepScreenAwake && Boolean(activeSession))

  // Live records: best of each exercise before this workout (the edited log excluded).
  const prMode = livePrDisplay(settings.livePrDisplay)
  const prExerciseIds = activeSession?.entries.map((e) => e.exerciseId).join('|') ?? ''
  const editingLogId = activeSession?.editingLogId
  const editingStartIso = editingLogId ? activeSession?.startedAtIso : undefined
  const prPriors = useMemo(() => {
    const map = new Map<string, PrBest>()
    if (prMode === 'off') return map
    for (const id of prExerciseIds.split('|')) {
      if (id) map.set(id, priorBest(logs, id, estimateOneRepMax, { beforeIso: editingStartIso, excludeLogId: editingLogId }))
    }
    return map
    // oneRmFormula: estimateOneRepMax reads the formula chosen in Settings.
  }, [logs, prExerciseIds, prMode, editingLogId, editingStartIso, settings.oneRmFormula])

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

  const completeSession = (options: FinishSessionOptions) => {
    const saveAsTemplate = Boolean(options.saveAsTemplate)
    const created = finishActiveSession({ ...options, includeUncheckedSets: includeUncheckedOnFinish })
    if (!created) {
      toast.error(
        isEditing
          ? t('Il faut au moins une série avec des reps', 'At least one set with reps is required')
          : t('Coche au moins une série avec des reps pour enregistrer', 'Check at least one set with reps to save'),
      )
      return
    }
    setFinishPageOpen(false)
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
    setFinishPageOpen(true)
  }

  const handleFinish = () => {
    if (isEditing) {
      setIncludeUncheckedOnFinish(false)
      setFinishPageOpen(true)
      return
    }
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

  if (finishPageOpen) {
    const original = isEditing ? logs.find((l) => l.id === activeSession.editingLogId) : undefined
    return (
      <FinishWorkoutView
        editing={isEditing}
        canSaveAsTemplate={!isEditing && !activeSession.templateId}
        initialNotes={original?.notes}
        initialCheckIn={original?.checkIn}
        onBack={() => setFinishPageOpen(false)}
        onSave={completeSession}
      />
    )
  }

  const getSetMenuObjects = () => {
    if (!setMenuTarget) return null
    // Match the entry that actually holds the set (set ids are unique), so the
    // same exercise listed twice in one workout opens the right occurrence.
    const entry = activeSession.entries.find(
      (e) => e.exerciseId === setMenuTarget.exerciseId && e.sets.some((s) => s.id === setMenuTarget.setId),
    )
    const setObj = entry?.sets.find((s) => s.id === setMenuTarget.setId)
    if (!entry || !setObj) return null
    return { entry, setObj }
  }

  /** Copies the open set's comment to the sets of the exercise that have none. */
  const copySetNote = () => {
    const data = getSetMenuObjects()
    if (!data || !setMenuTarget) return
    const targets = noteCopyTargets(data.entry.sets, data.setObj.id)
    for (const s of targets) {
      updateActiveSet(setMenuTarget.exerciseId, s.id, {
        note: data.setObj.note,
        noteKept: data.setObj.noteKept,
      })
    }
    toast.success(
      targets.length > 1
        ? t(`Commentaire copié sur ${targets.length} séries`, `Comment copied to ${targets.length} sets`)
        : t('Commentaire copié sur 1 série', 'Comment copied to 1 set'),
    )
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
    const prior = prPriors.get(entry.exerciseId)
    const pr = prior ? livePrState(entry.sets, prior, estimateOneRepMax, keypadTarget?.exerciseId === entry.exerciseId ? keypadTarget.setId : null) : null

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
            <IconButton
              variant="plain"
              size="xs"
              icon={HelpCircle}
              iconClassName="h-[15px] w-[15px]"
              label={t('Infos muscles', 'Muscle info')}
              onClick={() =>
                setInfoExId((prev) =>
                  prev === entry.exerciseId ? null : entry.exerciseId,
                )
              }
            />
            <IconButton
              variant="plain"
              size="xs"
              icon={MoreVertical}
              iconClassName="h-[15px] w-[15px]"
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

        {prMode === 'target' && pr && <PrRecordLine record={pr.record} />}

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
            // Live record of this set: done, or would be one with the values typed.
            const prKind = pr?.prSetIds.has(s.id) ? 'done' : pr?.candidateSetId === s.id ? 'candidate' : null
            const prMark = prMode === 'target' ? prKind : null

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
                    }}
                    data-haptic={s.completed ? 'select' : 'success'}
                    data-haptic-category="setCheck"
                    aria-label={
                      s.completed ? t('Décocher la série', 'Uncheck set') : t('Valider la série', 'Complete set')
                    }
                    className={cn(
                      'relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold transition-all active:scale-90',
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
                    <PrSetBadge
                      setId={s.id}
                      kind={prMode !== 'badge' ? null : prKind === 'done' ? 'hit' : prKind}
                    />
                  </button>

                  {/* Zone centrale aérée Charge (kg) + Reps */}
                  <div className="flex flex-1 items-center justify-center gap-5 pl-2">
                    <PrWeightCell setId={s.id} mark={prMark} className="flex items-baseline justify-end gap-1">
                      <SetValueInput
                        exerciseId={entry.exerciseId}
                        setId={s.id}
                        field="weight"
                        value={s.weightKg}
                        keypad={settings.inAppKeypad ?? true}
                        ariaLabel={t('Charge (kg)', 'Weight (kg)')}
                        onValueChange={(v) =>
                          updateActiveSet(entry.exerciseId, s.id, {
                            weightKg: v,
                          })
                        }
                        className={cn(
                          'w-12 bg-transparent text-right text-[14px] font-semibold tabular-nums outline-none',
                          prMark ? PR_CANDIDATE_TEXT : 'text-white',
                        )}
                        selectedClassName="rounded-md bg-white/25 px-0.5"
                        activeClassName="border-b-2 border-white"
                      />
                      <span className="text-[11px] text-zinc-400">kg</span>
                    </PrWeightCell>

                    <div className="flex items-baseline justify-end gap-1">
                      <SetValueInput
                        exerciseId={entry.exerciseId}
                        setId={s.id}
                        field="reps"
                        value={s.reps}
                        keypad={settings.inAppKeypad ?? true}
                        ariaLabel={t('Répétitions', 'Reps')}
                        onValueChange={(v) =>
                          updateActiveSet(entry.exerciseId, s.id, {
                            reps: v,
                          })
                        }
                        className="w-9 bg-transparent text-right text-[14px] font-semibold text-white tabular-nums outline-none"
                        selectedClassName="rounded-md bg-white/25 px-0.5"
                        activeClassName="border-b-2 border-white"
                      />
                      <span className="text-[11px] text-zinc-400">reps</span>
                    </div>
                  </div>

                  {/* Raccourci discret disques + Menu série ⋮ */}
                  <div className="flex shrink-0 items-center gap-0.5">
                    {settings.showPlateCalculatorOnSets && (
                      <IconButton
                        variant="plain"
                        size="2xs"
                        icon={Disc}
                        className="text-zinc-500"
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
                      variant="plain"
                      size="2xs"
                      icon={MessageSquare}
                      className={s.note?.trim() ? 'text-white' : 'text-zinc-500'}
                      label={
                        s.note?.trim()
                          ? t('Modifier le commentaire de la série', 'Edit set comment')
                          : t('Commenter la série', 'Comment on set')
                      }
                      onClick={() =>
                        setSetMenuTarget({
                          exerciseId: entry.exerciseId,
                          setId: s.id,
                          subView: 'note',
                        })
                      }
                    />
                    <IconButton
                      variant="plain"
                      size="2xs"
                      icon={MoreVertical}
                      className="text-zinc-500"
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
                  <button
                    type="button"
                    data-set-note
                    onClick={() =>
                      setSetMenuTarget({
                        exerciseId: entry.exerciseId,
                        setId: s.id,
                        subView: 'note',
                      })
                    }
                    className="flex w-full items-start gap-1.5 py-1.5 pl-9 pr-2 text-left text-[12px] text-zinc-400 active:opacity-75"
                  >
                    {s.noteKept ? (
                      <Pin className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
                    ) : (
                      <MessageSquare className="mt-0.5 h-3 w-3 shrink-0 text-zinc-500" />
                    )}
                    <span className="line-clamp-3 min-w-0 whitespace-pre-line break-words">{s.note}</span>
                  </button>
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
  const estSecondsLeft =
    settings.showEstimatedFinishTime && remainingSetsCount > 0
      ? remainingSetsCount * (settings.defaultRestSeconds + 35)
      : null

  const setMenuData = getSetMenuObjects()
  const exMenuObj = getExMenuObject()

  return (
    <div className={typing ? 'space-y-4 pb-[380px]' : 'space-y-4 pb-16'}>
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
                  <WorkoutClock session={activeSession} />
                </p>
              )}
              {!isEditing && estSecondsLeft !== null && (
                <span className="text-[11px] font-medium text-zinc-500 tabular-nums">
                  · {t('Fin', 'End')} ~<EstimatedEnd secondsLeft={estSecondsLeft} />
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

          <IconButton
            variant="surface"
            size="md"
            icon={Settings}
            label={t('Réglages séance', 'Workout settings')}
            onClick={() => setWorkoutConfigOpen(true)}
          />

          <button
            type="button"
            data-haptic="success"
            data-haptic-category="workoutFinish"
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
        <p className="rounded-2xl border border-white/[0.06] bg-[#141416] px-4 py-3 text-[11px] text-zinc-500">
          {t(
            'Corrige charges, reps, séries ou exercices puis valide avec ✓ (date, durée et commentaire à l’étape suivante).',
            'Fix weights, reps, sets or exercises then tap ✓ (date, duration and comment come next).',
          )}
        </p>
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
        <div
          onClick={() => setCancelConfirm(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              isEditing
                ? t('Annuler les modifications ?', 'Discard changes?')
                : t('Abandonner cette séance ?', 'Discard this workout?')
            }
            onClick={(e) => e.stopPropagation()}
            className="bento-surface w-full max-w-sm space-y-4 rounded-[26px] p-5"
          >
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
              <Button
                variant="secondary"
                size="md"
                className="text-xs"
                onClick={() => setCancelConfirm(false)}
              >
                {t('Continuer', 'Continue')}
              </Button>
              <Button
                variant="danger"
                size="md"
                className="text-xs"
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

      {/* Fin de séance avec des séries non cochées : tout valider ou les ignorer */}
      {uncheckedPromptOpen && (
        <div
          onClick={() => setUncheckedPromptOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="unchecked-sets-title"
            onClick={(e) => e.stopPropagation()}
            className="bento-surface w-full max-w-sm space-y-4 rounded-[26px] p-5 text-xs"
          >
            <div className="flex items-center justify-between">
              <p id="unchecked-sets-title" className="text-[16px] font-bold text-white">
                {t('Séries non validées', 'Unchecked sets')}
              </p>
              <IconButton
                variant="subtle"
                size="xs"
                icon={X}
                iconClassName="h-4 w-4"
                label={t('Fermer', 'Close')}
                onClick={() => setUncheckedPromptOpen(false)}
              />
            </div>

            <p className="text-zinc-400">
              {t(
                `${uncheckedCount} série${uncheckedCount > 1 ? 's' : ''} remplie${uncheckedCount > 1 ? 's' : ''} mais pas cochée${uncheckedCount > 1 ? 's' : ''}. Que veux-tu en faire ?`,
                `${uncheckedCount} set${uncheckedCount > 1 ? 's are' : ' is'} filled in but not checked. What should we do with ${uncheckedCount > 1 ? 'them' : 'it'}?`,
              )}
            </p>

            <div className="no-scrollbar max-h-[34dvh] divide-y divide-white/[0.06] overflow-y-auto rounded-2xl border border-white/[0.08] bg-black/45">
              {uncheckedByExercise.map((item) => (
                <div
                  key={item.exerciseId}
                  className="flex items-center justify-between gap-3 px-3 py-2.5"
                >
                  <span className="truncate text-[13px] font-medium text-white">
                    {getExerciseById(item.exerciseId)?.name ?? item.exerciseId}
                  </span>
                  <span className="shrink-0 rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[11px] font-semibold text-zinc-200 tabular-nums">
                    {item.count} {t(item.count > 1 ? 'séries' : 'série', item.count > 1 ? 'sets' : 'set')}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-1">
              <Button
                variant="confirm"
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
                variant="secondary"
                size="md"
                fullWidth
                disabled={!hasCompletedSet}
                data-haptic-category="workoutFinish"
                onClick={() => proceedToSave(false)}
              >
                {t('Terminer sans les enregistrer', 'Finish without them')}
              </Button>
              {!hasCompletedSet && (
                <p className="px-2 text-center text-[11px] text-zinc-500">
                  {t(
                    'Aucune série cochée : sans les valider, il n’y aurait rien à enregistrer.',
                    'No set is checked: without them there would be nothing to save.',
                  )}
                </p>
              )}
              <Button
                variant="outline"
                size="md"
                fullWidth
                onClick={() => setUncheckedPromptOpen(false)}
              >
                {t('Revenir à la séance', 'Back to workout')}
              </Button>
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
            role="dialog"
            aria-modal="true"
            aria-label={t('Options de la série', 'Set options')}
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
                  {t('Commentaire sur la série', 'Set comment')}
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
                  <span>{t('Commentaire sur la série', 'Set comment')}</span>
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
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[13px] text-zinc-200">
                    {t('Garder pour les prochaines séances', 'Keep for next workouts')}
                  </span>
                  <ToggleSwitch
                    checked={setMenuData.setObj.noteKept ?? false}
                    onChange={(noteKept) =>
                      updateActiveSet(setMenuTarget.exerciseId, setMenuTarget.setId, { noteKept })
                    }
                    ariaLabel={t('Garder pour les prochaines séances', 'Keep for next workouts')}
                  />
                </div>
                {noteCopyTargets(setMenuData.entry.sets, setMenuData.setObj.id).length > 0 && (
                  <button
                    type="button"
                    onClick={copySetNote}
                    className="w-full rounded-xl bg-white/[0.08] py-2.5 text-[13px] font-semibold text-white active:opacity-75"
                  >
                    {t('Copier partout', 'Copy to all')}
                  </button>
                )}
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
            role="dialog"
            aria-modal="true"
            aria-label={getExerciseById(exMenuTarget.exerciseId)?.name ?? t("Options de l'exercice", 'Exercise options')}
            className="w-full max-w-sm space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bento-surface rounded-2xl px-4 py-3 text-[15px] font-bold text-white">
              {getExerciseById(exMenuTarget.exerciseId)?.name}
            </div>

            {exMenuTarget.subView === 'menu' && (
              <div className="bento-surface divide-y divide-white/[0.06] overflow-hidden rounded-[22px]">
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
                  <NumberInput
                    integer
                    min={15}
                    placeholder={`${settings.defaultRestSeconds}`}
                    value={exMenuObj.restSecondsOverride}
                    onValueChange={(v) => updateActiveExerciseRest(exMenuTarget.exerciseId, v)}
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
                      <NumberInput
                        min={0.5}
                        emptyValue={2.5}
                        value={
                          (
                            exMenuObj.overloadOverride ??
                            settings.defaultOverload
                          ).weightStepKg
                        }
                        onValueChange={(v) => {
                          const cur =
                            exMenuObj.overloadOverride ??
                            settings.defaultOverload
                          updateActiveExerciseOverload(
                            exMenuTarget.exerciseId,
                            {
                              ...cur,
                              weightStepKg:
                                v,
                            },
                          )
                        }}
                        className="w-12 rounded bg-black/50 px-1.5 py-1 text-right text-white"
                      />
                    </label>
                    <label className="flex items-center justify-between text-zinc-400">
                      <span>{t('Reps cible', 'Target reps')}</span>
                      <NumberInput
                        min={1}
                        integer
                        emptyValue={10}
                        value={
                          (
                            exMenuObj.overloadOverride ??
                            settings.defaultOverload
                          ).targetReps
                        }
                        onValueChange={(v) => {
                          const cur =
                            exMenuObj.overloadOverride ??
                            settings.defaultOverload
                          updateActiveExerciseOverload(
                            exMenuTarget.exerciseId,
                            {
                              ...cur,
                              targetReps: v,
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
      <Sheet open={workoutConfigOpen} onOpenChange={setWorkoutConfigOpen}>
        <SheetHeader
          title={t('Réglages de la séance', 'Workout settings')}
          description={t('Paramètres de la séance en cours', 'Settings for the current workout')}
        />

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
            <span className="text-zinc-400">{t('Couleur attribuée à la séance', 'Workout color')}</span>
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

          <Button
            variant="success"
            size="md"
            fullWidth
            className="text-xs"
            onClick={() => {
              const createdTpl = saveActiveSessionAsTemplate()
              if (createdTpl) {
                toast.success(
                  t(
                    `Modèle « ${createdTpl.name} » enregistré dans Mes séances`,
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
            {t('Enregistrer cette séance comme modèle', 'Save this workout as a template')}
          </Button>

          <Button
            variant="secondary"
            size="md"
            fullWidth
            className="text-xs"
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

        <div className="no-scrollbar flex-1 space-y-1.5 overflow-y-auto pb-4">
          <GrowingList items={filteredCatalog} render={(ex) => (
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
          )} />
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
