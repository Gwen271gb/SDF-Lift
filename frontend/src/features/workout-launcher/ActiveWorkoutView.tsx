import { useKeypadState } from '@/lib/setKeypad'
import { SetValueInput } from '@/components/ui/SetValueInput'
import { lazy, useMemo, useState } from 'react'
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
  MessageSquare,
  Pin,
  MoreVertical,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Settings,
  TrendingUp,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { noteCopyTargets } from '@/lib/setNotes'
import { useSessionElapsed, useTick, type SessionClock } from '@/lib/liveClock'
import { useScreenAwake } from '@/lib/screenAwake'
import { PlateCalculatorDrawer } from '@/components/tools/PlateCalculatorDrawer'
import { BentoBox } from '@/components/ui/BentoBox'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { SortableArea, SortableItem } from '@/components/ui/SortableList'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import {
  getAllExercises,
  getExerciseById,
  getMuscleLabel,
  matchesExerciseQuery,
} from '@/data/exerciseCatalog'
import { useI18n } from '@/lib/i18n'
import { GrowingList } from '@/lib/growingList'
import { SupersetGroup } from '@/components/workout/SupersetGroup'
import { groupSupersetBlocks, nextInGroupIndex } from '@/lib/superset'
import { entryKey } from '@/lib/workoutEntries'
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
import { ExerciseMenuSheet, type ExerciseMenuTarget } from './ExerciseMenuSheet'
import { SetNoteSheet } from './SetNoteSheet'
import type { ActiveExerciseDraft, SetType } from '@/types/workout'
import { Sheet, SheetHeader } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { MenuItem } from '@/components/ui/MenuItem'
import { SearchField } from '@/components/ui/SearchField'
import { MaterialShape } from '@/components/ui/MaterialShape'
import { motion } from 'motion/react'
import { springs } from '@/theme'
import { PR_CANDIDATE_TEXT, PrRecordLine, PrSetBadge, PrWeightCell } from '@/components/workout/LivePr'
import { livePrDisplay, livePrState, priorBest, type PrBest } from '@/lib/livePr'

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
    reorderActiveExercises,
    addSetToActiveExercise,
    addWarmupRampToActiveExercise,
    updateActiveSet,
    toggleActiveSetCompleted,
    removeActiveSet,
    updateSettings,
  } = useAppData()

  const [workoutConfigOpen, setWorkoutConfigOpen] = useState(false)
  const [cancelConfirm, setCancelConfirm] = useState(false)
  // Full page shown by ✓: start / end, name, comment, check-in sliders.
  const [finishPageOpen, setFinishPageOpen] = useState(false)
  // Fin de séance avec des séries non cochées : on demande quoi en faire
  const [uncheckedPromptOpen, setUncheckedPromptOpen] = useState(false)
  const [includeUncheckedOnFinish, setIncludeUncheckedOnFinish] = useState(false)

  // Modales contextuelles (fidèles aux captures StrengthLog)
  const [setMenuTarget, setSetMenuTarget] = useState<{
    /** entryKey of the exercise holding the set. */
    exerciseId: string
    setId: string
    subView: 'menu' | 'set-type' | 'quick-stats' | 'note'
  } | null>(null)

  const [exMenuTarget, setExMenuTarget] = useState<ExerciseMenuTarget | null>(null)

  const [infoExId, setInfoExId] = useState<string | null>(null)
  const [pickerState, setPickerState] = useState<{
    open: boolean
    /** entryKey of the exercise being replaced. */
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
      key: entryKey(e),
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
    const entry = activeSession.entries.find(
      (e) => entryKey(e) === setMenuTarget.exerciseId,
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

  const renderExerciseCard = (
    entry: ActiveExerciseDraft,
    entryIdx: number,
    dragHandle?: React.ReactNode,
  ) => {
    const def = getExerciseById(entry.exerciseId)
    if (!def) return null
    // Identifies this card: the same exercise can be in the workout twice.
    const ek = entryKey(entry)

    const rule = entry.overloadOverride ?? settings.defaultOverload
    // Pas de suggestion de charge quand on corrige une séance passée
    const overload = isEditing
      ? null
      : computeOverloadSuggestion(logs, entry.exerciseId, rule)
    const quick = computeQuickExerciseStats(logs, entry.exerciseId)
    const prior = prPriors.get(entry.exerciseId)
    // Same exercise earlier in this workout: its done sets raise the record to beat.
    const earlierSets = activeSession.entries
      .slice(0, entryIdx)
      .filter((e) => e.exerciseId === entry.exerciseId)
      .flatMap((e) => e.sets.filter((s) => s.completed))
    const pr = prior
      ? livePrState([...earlierSets, ...entry.sets], prior, estimateOneRepMax, keypadTarget?.exerciseId === ek ? keypadTarget.setId : null)
      : null

    let workingNum = 0

    return (
      <div key={ek} id={`ex-card-${ek}`} className="scroll-mt-20">
      <BentoBox span={2} className="overflow-hidden rounded-[32px] p-0">
        {/* En-tête de l'exercice façon StrengthLog */}
        <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {dragHandle}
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
                  prev === ek ? null : ek,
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
                  entryKey: ek,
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
                entryKey: ek,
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
        {infoExId === ek && (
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
            onClick={() => addSetToActiveExercise(ek, 'warmup')}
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
              addWarmupRampToActiveExercise(ek)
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
            // Live record of this set: done, or would be one with the values typed.
            const prKind = pr?.prSetIds.has(s.id) ? 'done' : pr?.candidateSetId === s.id ? 'candidate' : null
            const prMark = prMode === 'target' ? prKind : null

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
                      toggleActiveSetCompleted(ek, s.id)
                      if (!s.completed) {
                        // Superset : enchainer sur l'exercice suivant du groupe
                        const at = activeSession.entries.findIndex(
                          (e) => entryKey(e) === ek,
                        )
                        const nextIdx = nextInGroupIndex(activeSession.entries, at)
                        if (nextIdx >= 0) {
                          const nextId = entryKey(activeSession.entries[nextIdx])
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
                    className="relative shrink-0 transition-transform active:scale-90"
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
                    <PrSetBadge
                      setId={s.id}
                      kind={prMode !== 'badge' ? null : prKind === 'done' ? 'hit' : prKind}
                    />
                  </button>

                  {/* Zone centrale aérée Charge (kg) + Reps */}
                  <div className="flex flex-1 items-center justify-center gap-5 pl-2">
                    <PrWeightCell setId={s.id} mark={prMark} className="flex items-baseline justify-end gap-1">
                      <SetValueInput
                        exerciseId={ek}
                        setId={s.id}
                        field="weight"
                        value={s.weightKg}
                        keypad={settings.inAppKeypad ?? true}
                        ariaLabel={t('Charge (kg)', 'Weight (kg)')}
                        onValueChange={(v) =>
                          updateActiveSet(ek, s.id, {
                            weightKg: v,
                          })
                        }
                        className={cn(
                          'w-12 bg-transparent text-right text-body-medium font-semibold tabular-nums outline-none',
                          prMark ? PR_CANDIDATE_TEXT : 'text-on-surface',
                        )}
                        selectedClassName="rounded-md bg-primary/35 px-0.5"
                        activeClassName="border-b-2 border-primary"
                      />
                      <span className="text-label-small text-on-surface-variant">kg</span>
                    </PrWeightCell>

                    <div className="flex items-baseline justify-end gap-1">
                      <SetValueInput
                        exerciseId={ek}
                        setId={s.id}
                        field="reps"
                        value={s.reps}
                        keypad={settings.inAppKeypad ?? true}
                        ariaLabel={t('Répétitions', 'Reps')}
                        onValueChange={(v) =>
                          updateActiveSet(ek, s.id, {
                            reps: v,
                          })
                        }
                        className="w-9 bg-transparent text-right text-body-medium font-semibold text-on-surface tabular-nums outline-none"
                        selectedClassName="rounded-md bg-primary/35 px-0.5"
                        activeClassName="border-b-2 border-primary"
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
                        // Very narrow screens: only in the ⋮ menu
                        className="max-[359px]:hidden"
                        label={t('Calculateur de disques', 'Plate calculator')}
                        onClick={() =>
                          setPlateCalcTarget({
                            open: true,
                            exerciseId: ek,
                            setId: s.id,
                            weightKg: s.weightKg,
                          })
                        }
                      />
                    )}
                    <IconButton
                      variant="standard"
                      size="xs"
                      icon={MessageSquare}
                      className={s.note?.trim() ? 'text-primary' : undefined}
                      label={
                        s.note?.trim()
                          ? t('Modifier le commentaire de la série', 'Edit set comment')
                          : t('Commenter la série', 'Comment on set')
                      }
                      onClick={() =>
                        setSetMenuTarget({
                          exerciseId: ek,
                          setId: s.id,
                          subView: 'note',
                        })
                      }
                    />
                    <IconButton
                      variant="standard"
                      size="xs"
                      icon={MoreVertical}
                      label={t('Options de la série', 'Set options')}
                      onClick={() =>
                        setSetMenuTarget({
                          exerciseId: ek,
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
                        exerciseId: ek,
                        setId: s.id,
                        subView: 'note',
                      })
                    }
                    className="flex w-full items-start gap-1.5 py-1.5 pl-11 pr-2 text-left text-body-small text-on-surface-variant active:opacity-75"
                  >
                    {s.noteKept ? (
                      <Pin className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                    ) : (
                      <MessageSquare className="mt-0.5 h-3 w-3 shrink-0 text-outline" />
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
            onClick={() => addSetToActiveExercise(ek, 'working')}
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
  const estSecondsLeft =
    settings.showEstimatedFinishTime && remainingSetsCount > 0
      ? remainingSetsCount * (settings.defaultRestSeconds + 35)
      : null

  const setMenuData = getSetMenuObjects()

  return (
    <div className={typing ? 'space-y-4 pb-[380px]' : 'space-y-4 pb-16'}>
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
                <WorkoutClock session={activeSession} />
              </p>
            </>
          )}
          {!isEditing && estSecondsLeft !== null && (
            <p className="mt-1 text-body-medium text-on-surface-variant tabular-nums">
              {t('Fin estimée', 'Estimated end')} ~<EstimatedEnd secondsLeft={estSecondsLeft} />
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
        <p className="rounded-[20px] bg-surface-container px-4 py-3 text-body-small text-on-surface-variant">
          {t(
            'Corrige charges, reps, séries ou exercices puis valide avec ✓ (date, durée et commentaire à l’étape suivante).',
            'Fix weights, reps, sets or exercises then tap ✓ (date, duration and comment come next).',
          )}
        </p>
      )}

      {/* Liste des exercices (poignée ⋮⋮ toujours active : maintenir puis glisser) */}
      {activeSession.entries.length === 0 ? (
        <BentoBox span={2} className="p-6 text-center text-body-medium text-outline">
          {t('Aucun exercice dans cette séance. Ajoute ton premier exercice ci-dessous.', 'No exercises in this workout. Add your first exercise below.')}
        </BentoBox>
      ) : (
        <SortableArea
          ids={activeSession.entries.map(entryKey)}
          onReorder={reorderActiveExercises}
        >
          <div className="space-y-3">
            {groupSupersetBlocks(activeSession.entries).map((block) => {
              const cards = activeSession.entries
                .slice(block.start, block.start + block.count)
                .map((entry, k) => (
                  <SortableItem key={entryKey(entry)} id={entryKey(entry)}>
                    {(handle) => renderExerciseCard(entry, block.start + k, handle)}
                  </SortableItem>
                ))
              return block.supersetId ? (
                <SupersetGroup key={block.supersetId} ordinal={block.ordinal}>
                  {cards}
                </SupersetGroup>
              ) : (
                cards
              )
            })}
          </div>
        </SortableArea>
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
              key={item.key}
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
      {setMenuTarget && setMenuData && setMenuTarget.subView !== 'note' && (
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
          </div>
        </div>
      )}

      <SetNoteSheet
        target={
          setMenuTarget?.subView === 'note' && setMenuData
            ? {
                setLabel: `${setMenuData.setObj.weightKg} kg × ${setMenuData.setObj.reps} reps`,
                note: setMenuData.setObj.note ?? '',
                kept: setMenuData.setObj.noteKept ?? false,
                copyCount: noteCopyTargets(setMenuData.entry.sets, setMenuData.setObj.id).length,
              }
            : null
        }
        onChange={(note) =>
          setMenuTarget && updateActiveSet(setMenuTarget.exerciseId, setMenuTarget.setId, { note })
        }
        onKeptChange={(noteKept) =>
          setMenuTarget && updateActiveSet(setMenuTarget.exerciseId, setMenuTarget.setId, { noteKept })
        }
        onCopy={copySetNote}
        onClose={() => setSetMenuTarget(null)}
      />

      {/* Menu ⋮ d'un exercice (bottom sheet M3) */}
      <ExerciseMenuSheet
        target={exMenuTarget}
        onTargetChange={setExMenuTarget}
        onInspect={(exerciseId, tab) => setInspectExercise({ exerciseId, tab })}
        onReplace={(key) => {
          setExSearch('')
          setPickerState({ open: true, replacingExerciseId: key })
        }}
      />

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
            <span className="text-on-surface-variant">{t('Couleur attribuée à la séance', 'Workout color')}</span>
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
