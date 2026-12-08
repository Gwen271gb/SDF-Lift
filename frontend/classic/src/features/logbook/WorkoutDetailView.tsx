import { useMemo, useState } from 'react'
import {
  Check,
  Clock,
  Flame,
  Pencil,
  Play,
  Share2,
  Sparkles,
  Trash2,
  MessageSquareText,
} from 'lucide-react'
import { CHECK_IN_SCALES, checkInMark } from '../../../../src/lib/finishWorkout'
import { toast } from 'sonner'
import { BentoBox } from '@/components/ui/BentoBox'
import { ShareWorkoutCardDrawer } from '@/features/logbook/ShareWorkoutCardDrawer'
import { getExerciseById, getMuscleLabel } from '@/data/exerciseCatalog'
import { getWorkoutColor, WORKOUT_COLORS } from '@/data/workoutColors'
import {
  StrengthLogBodySvg,
  type BodyMuscleId,
} from '@/features/stats/StrengthLogBodySvg'
import { useI18n } from '@/lib/i18n'
import { SupersetGroup } from '@/components/workout/SupersetGroup'
import { groupSupersetBlocks } from '@/lib/superset'
import {
  computeMuscleBreakdown,
  computeWorkoutHighlights,
  computeWorkoutTotals,
  estimateOneRepMax,
  formatDurationMinutes,
} from '@/lib/statsEngine'
import { formatFrenchNumber, cn } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { LoggedWorkout, WorkoutColorToken } from '@/types/workout'
import { IconButton } from '@/components/ui/IconButton'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { SectionTitle } from '@/components/ui/SectionTitle'
import { muscleIntensityLevel } from '../../../../src/lib/muscleIntensity'

/** Same ramp as the heatmap card (index = intensity level). */
const MUSCLE_HEAT_COLORS = ['#9ca2ae', '#f2b8b5', '#f18c86', '#ee5f56', '#df423a'] as const

interface WorkoutDetailViewProps {
  workout: LoggedWorkout
  onBack: () => void
  onTrainAgain: (workout: LoggedWorkout) => void
}

export function WorkoutDetailView({
  workout,
  onBack,
  onTrainAgain,
}: WorkoutDetailViewProps) {
  const {
    logs,
    settings,
    updateLoggedWorkoutColor,
    deleteLoggedWorkout,
    restoreLoggedWorkout,
    startEditingLoggedWorkout,
  } = useAppData()
  const { t, lang, isEn } = useI18n()
  const [selectedMuscle, setSelectedMuscle] = useState<BodyMuscleId | null>(null)
  const [editingColor, setEditingColor] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)

  const liveWorkout = logs.find((l) => l.id === workout.id) ?? workout
  const colorMeta = getWorkoutColor(liveWorkout.colorId)
  const totals = useMemo(() => computeWorkoutTotals(liveWorkout), [liveWorkout])
  const highlights = useMemo(
    () => computeWorkoutHighlights(liveWorkout, logs),
    [liveWorkout, logs],
  )
  const muscleBreakdown = useMemo(
    () => computeMuscleBreakdown([liveWorkout]),
    [liveWorkout],
  )

  const muscleFillMap = useMemo(() => {
    const m = new Map<BodyMuscleId, string>()
    for (const item of muscleBreakdown) {
      const level = muscleIntensityLevel(item.effectiveSets, 'day')
      if (level > 0) m.set(item.muscle, MUSCLE_HEAT_COLORS[level])
    }
    return m
  }, [muscleBreakdown])

  const formattedDate = useMemo(() => {
    const d = new Date(liveWorkout.startedAt)
    const raw = d.toLocaleDateString(isEn ? 'en-US' : 'fr-FR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })
    return raw.charAt(0).toUpperCase() + raw.slice(1)
  }, [liveWorkout.startedAt, isEn])

  const handleColorPick = (next: WorkoutColorToken) => {
    updateLoggedWorkoutColor(liveWorkout.id, next)
    setEditingColor(false)
    toast.success(
      t(
        `Couleur mise à jour : ${getWorkoutColor(next).label}`,
        `Color updated: ${getWorkoutColor(next).label}`,
      ),
    )
  }

  const handleDelete = () => {
    const deleted = liveWorkout
    deleteLoggedWorkout(deleted.id)
    toast.success(t('Séance supprimée du journal', 'Workout deleted'), {
      duration: 6000,
      action: {
        label: t('Annuler', 'Undo'),
        onClick: () => restoreLoggedWorkout(deleted),
      },
    })
    onBack()
  }

  const handleEdit = () => {
    if (!startEditingLoggedWorkout(liveWorkout.id)) {
      toast.error(
        t(
          'Termine ou abandonne la séance en cours avant de modifier celle-ci',
          'Finish or discard the active workout before editing this one',
        ),
      )
    }
  }

  const selectedMuscleItem = selectedMuscle
    ? muscleBreakdown.find((m) => m.muscle === selectedMuscle)
    : null

  return (
    <div className="space-y-4">
      {/* Header */}
      <PageHeader
        title={liveWorkout.title}
        subtitle={formattedDate}
        size="sm"
        onBack={onBack}
        backLabel={t('Retour au journal', 'Back to log')}
        actions={
          <>
            <IconButton
              icon={Share2}
              label={t('Partager la séance', 'Share workout')}
              size="md"
              className="text-zinc-300 hover:text-white"
              onClick={() => setShareOpen(true)}
            />
            <button
              type="button"
              onClick={() => setEditingColor((v) => !v)}
              aria-label={t(`Couleur : ${colorMeta.defaultTag}`, `Color: ${colorMeta.defaultTag}`)}
              title={t(`Couleur : ${colorMeta.defaultTag}`, `Color: ${colorMeta.defaultTag}`)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-[#18181b] active:scale-95"
            >
              <span
                className="h-3.5 w-3.5 rounded-full"
                style={{ backgroundColor: colorMeta.hex }}
              />
            </button>
            <IconButton
              icon={Trash2}
              label={t('Supprimer la séance', 'Delete workout')}
              size="md"
              className="text-zinc-400 hover:text-rose-400"
              onClick={handleDelete}
            />
          </>
        }
      />

      {/* Sélecteur rapide de couleur */}
      {editingColor && (
        <BentoBox span={2} className="space-y-2 p-3.5">
          <p className="text-xs font-medium text-zinc-400">
            {t('Attribuer une nouvelle couleur à cette séance :', 'Assign a new color to this workout:')}
          </p>
          <div className="flex flex-wrap gap-2">
            {WORKOUT_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => handleColorPick(c.id)}
                className={cn(
                  'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
                  liveWorkout.colorId === c.id
                    ? 'border-white/40 bg-white/15 text-white'
                    : 'border-white/[0.08] bg-black/40 text-zinc-300',
                )}
              >
                <span
                  className="flex h-3 w-3 items-center justify-center rounded-full"
                  style={{ backgroundColor: c.hex }}
                >
                  {liveWorkout.colorId === c.id && (
                    <Check className="h-2 w-2 text-black" strokeWidth={3} />
                  )}
                </span>
                <span>{getWorkoutColor(c.id).defaultTag}</span>
              </button>
            ))}
          </div>
        </BentoBox>
      )}

      {/* Méta durée & kcal + CTA Refaire */}
      <div className="flex items-center justify-between gap-3 px-1 text-xs text-zinc-400">
        <span className="flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5 text-zinc-500" />
          {t('Durée :', 'Duration:')}{' '}
          <strong className="text-white">
            {formatDurationMinutes(totals.durationMinutes)}
          </strong>
        </span>
        {settings.showCaloriesCalculation && liveWorkout.kcal && (
          <span className="flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            <strong className="text-white">{liveWorkout.kcal}</strong> kcal
          </span>
        )}
      </div>

      <div className="grid grid-cols-[1fr_1.6fr] gap-2">
        <Button
          variant="secondary"
          size="lg"
          className="flex bg-transparent"
          onClick={handleEdit}
        >
          <Pencil className="h-4 w-4" />
          {t('Modifier', 'Edit')}
        </Button>
        <Button
          variant="secondary"
          size="lg"
          className="flex"
          onClick={() => onTrainAgain(liveWorkout)}
        >
          <Play className="h-4 w-4 fill-white" />
          {t('Refaire', 'Repeat')}
        </Button>
      </div>

      {(liveWorkout.notes || liveWorkout.checkIn) && (
        <BentoBox span={2} className="p-4">
          <div className="space-y-3" data-workout-notes="true">
            {liveWorkout.notes && (
              <p className="flex gap-2.5 text-[14px] whitespace-pre-line text-zinc-200">
                <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
                <span className="min-w-0 break-words">{liveWorkout.notes}</span>
              </p>
            )}
            {liveWorkout.checkIn && (
              <div className="flex flex-wrap gap-1.5">
                {CHECK_IN_SCALES.filter((s) => liveWorkout.checkIn?.[s.key] !== undefined).map((s) => (
                  <span
                    key={s.key}
                    className="rounded-full border border-white/[0.08] bg-black/40 px-2.5 py-1 text-[11px] text-zinc-300"
                  >
                    {lang === 'en' ? s.label[1] : s.label[0]} ·{' '}
                    <strong className="text-white">{checkInMark(s.key, liveWorkout.checkIn?.[s.key] ?? 50, lang)}</strong>
                  </span>
                ))}
              </div>
            )}
          </div>
        </BentoBox>
      )}
      {/* Carte Résumé + Heatmap musculaire (pasted-image-11-34-19) */}
      <BentoBox span={2} accentColor={colorMeta.hex} className="space-y-4 p-4 pl-5">
        <p className="text-[16px] font-semibold text-white">
          {t('Résumé', 'Summary')}
        </p>

        <div className="grid grid-cols-2 items-center gap-3 px-1 py-2">
          <StrengthLogBodySvg
            side="front"
            getMuscleFill={(m) => muscleFillMap.get(m) ?? '#9ca2ae'}
            selectedMuscle={selectedMuscle}
            onSelectMuscle={(m) =>
              setSelectedMuscle((prev) => (prev === m ? null : m))
            }
            className="mx-auto w-[90%]"
          />
          <StrengthLogBodySvg
            side="back"
            getMuscleFill={(m) => muscleFillMap.get(m) ?? '#9ca2ae'}
            selectedMuscle={selectedMuscle}
            onSelectMuscle={(m) =>
              setSelectedMuscle((prev) => (prev === m ? null : m))
            }
            className="mx-auto w-[90%]"
          />
        </div>

        {selectedMuscle && (
          <div className="rounded-2xl border border-white/10 bg-black/45 px-3 py-2 text-xs">
            <span className="font-semibold text-white">
              {getMuscleLabel(selectedMuscle, lang)}
            </span>{' '}
            <span className="text-zinc-400">
              —{' '}
              {selectedMuscleItem
                ? `${selectedMuscleItem.primarySets} ${t('séries princ.', 'primary sets')} · ${selectedMuscleItem.secondarySets} ${t('sec.', 'sec.')}`
                : t('Non sollicité', 'Not worked')}
            </span>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3 border-t border-white/[0.06] pt-3 tabular-nums">
          <div>
            <p className="text-[11px] text-zinc-500">{t('Exercices', 'Exercises')}</p>
            <p className="mt-0.5 text-[16px] font-bold text-white">
              {totals.exercisesCount}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-500">{t('Séries', 'Sets')}</p>
            <p className="mt-0.5 text-[16px] font-bold text-white">
              {totals.sets}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-500">Reps</p>
            <p className="mt-0.5 text-[16px] font-bold text-white">
              {totals.reps}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-500">Volume</p>
            <p className="mt-0.5 text-[16px] font-bold text-white">
              {formatFrenchNumber(totals.liftedKg)}{' '}
              <span className="text-xs font-normal text-zinc-400">kg</span>
            </p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-500">{t('Plus lourd', 'Heaviest')}</p>
            <p className="mt-0.5 text-[16px] font-bold text-white">
              {formatFrenchNumber(totals.heaviestKg)}{' '}
              <span className="text-xs font-normal text-zinc-400">kg</span>
            </p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-500">{t('Moyenne', 'Average')}</p>
            <p className="mt-0.5 text-[16px] font-bold text-white">
              {formatFrenchNumber(totals.averageWeightKg)}{' '}
              <span className="text-xs font-normal text-zinc-400">kg</span>
            </p>
          </div>
        </div>
      </BentoBox>

      {/* Highlights / Records personnels */}
      {highlights.length > 0 && (
        <BentoBox span={2} className="space-y-2.5 p-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <p className="text-[15px] font-semibold text-white">
              Temps forts & Records (PR)
            </p>
          </div>
          <div className="space-y-2 border-t border-white/[0.06] pt-2.5">
            {highlights.map((pr, idx) => (
              <div
                key={`${pr.exerciseId}-${idx}`}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-medium text-white">
                  <span className="mr-1.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    PR
                  </span>
                  {pr.exerciseName}
                </span>
                <span className="shrink-0 font-semibold text-zinc-200 tabular-nums">
                  {pr.valueLabel}
                </span>
              </div>
            ))}
          </div>
        </BentoBox>
      )}

      {/* Détail des exercices & séries */}
      <div className="space-y-2.5">
        <SectionTitle variant="overline">
          {t('Détail des séries', 'Set details')}
        </SectionTitle>
        {groupSupersetBlocks(liveWorkout.entries).map((block) => {
          const cards = liveWorkout.entries
            .slice(block.start, block.start + block.count)
            .map((entry) => {
          const def = getExerciseById(entry.exerciseId)
          if (!def) return null
          return (
            <BentoBox key={entry.exerciseId} span={2} className="space-y-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[14px] font-semibold text-white">{def.name}</p>
                {entry.note && (
                  <span className="max-w-[55%] truncate rounded-full bg-white/[0.05] px-2 py-0.5 text-[11px] text-zinc-400">
                    {entry.note}
                  </span>
                )}
              </div>
              <div className="space-y-1">
                {entry.sets.map((s, idx) => (
                  <div
                    key={s.id}
                    className="rounded-xl bg-black/35 px-3 py-1.5 text-xs tabular-nums"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-zinc-500">{t('Série', 'Set')} {idx + 1}</span>
                        {s.setType === 'warmup' && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                            {t('Échauff.', 'Warm-up')}
                          </span>
                        )}
                        {s.setType === 'dropset' && (
                          <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-violet-300">
                            Drop set
                          </span>
                        )}
                      </div>
                      <span className="font-semibold text-white">
                        {s.weightKg} kg × {s.reps} reps
                      </span>
                      <div className="flex items-center gap-2">
                        {s.rir !== undefined && (
                          <span className="text-[10px] text-sky-300">
                            RIR {s.rir}
                          </span>
                        )}
                        <span className="text-[11px] text-zinc-400">
                          1RM ~{estimateOneRepMax(s.weightKg, s.reps)} kg
                        </span>
                      </div>
                    </div>
                    {s.note && (
                      <p className="mt-1 text-[11px] italic text-zinc-400">
                        {s.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </BentoBox>
          )
            })
          return block.supersetId ? (
            <SupersetGroup key={block.supersetId} ordinal={block.ordinal}>
              {cards}
            </SupersetGroup>
          ) : (
            cards
          )
        })}
      </div>

      <ShareWorkoutCardDrawer
        open={shareOpen}
        onOpenChange={setShareOpen}
        workout={liveWorkout}
      />
    </div>
  )
}
