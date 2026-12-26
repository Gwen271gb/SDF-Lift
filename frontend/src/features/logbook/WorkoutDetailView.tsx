import { useMemo, useState } from 'react'
import { muscleHeat } from '@/theme/dataColors'
import { Clock, Flame, MessageSquareText, Pencil, Play, Share2, Trash2, Trophy } from 'lucide-react'
import { CHECK_IN_SCALES, checkInMark } from '@/lib/finishWorkout'
import { muscleIntensityLevel } from '@/lib/muscleIntensity'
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
import { formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { LoggedWorkout, WorkoutColorToken } from '@/types/workout'
import { IconButton } from '@/components/ui/IconButton'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { CardHeader } from '@/components/ui/CardHeader'
import { ColorSwatch, ColorSwatchPicker } from '@/components/ui/ColorSwatchPicker'
import { ListItem } from '@/components/ui/ListItem'
import { MaterialShape } from '@/components/ui/MaterialShape'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Sheet, SheetHeader } from '@/components/ui/Sheet'
import { StatGrid } from '@/components/ui/StatGrid'
import { SetRow } from '@/components/workout/SetRow'
import { themeColor } from '@/theme/cssColor'

/** Unit after a value in a stat tile. */
function Unit({ children }: { children: string }) {
  return <span className="text-body-medium text-on-surface-variant">{children}</span>
}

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
      if (level > 0) m.set(item.muscle, muscleHeat(level))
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
              onClick={() => setShareOpen(true)}
            />
            <button
              type="button"
              onClick={() => setEditingColor(true)}
              aria-label={t(`Couleur : ${colorMeta.defaultTag}`, `Color: ${colorMeta.defaultTag}`)}
              title={t(`Couleur : ${colorMeta.defaultTag}`, `Color: ${colorMeta.defaultTag}`)}
              className="state-layer flex h-10 w-10 items-center justify-center rounded-full bg-surface-container-highest"
            >
              <ColorSwatch color={colorMeta.hex} size={22} />
            </button>
            <IconButton
              icon={Trash2}
              label={t('Supprimer la séance', 'Delete workout')}
              onClick={handleDelete}
            />
          </>
        }
      />

      {/* Couleur de la séance */}
      <Sheet open={editingColor} onOpenChange={setEditingColor}>
        <SheetHeader
          title={t('Couleur de la séance', 'Workout color')}
          description={t('Étiquette visuelle dans le journal et les stats', 'Visual tag in the log and stats')}
          showDescription
        />
        <ColorSwatchPicker
          className="pb-4"
          options={WORKOUT_COLORS.map((c) => ({
            value: c.id,
            color: c.hex,
            label: getWorkoutColor(c.id).defaultTag,
          }))}
          value={liveWorkout.colorId}
          onChange={handleColorPick}
        />
      </Sheet>

      <div className="grid grid-cols-[1fr_1.6fr] gap-2">
        <Button variant="tonal" size="md" icon={Pencil} onClick={handleEdit}>
          {t('Modifier', 'Edit')}
        </Button>
        <Button size="md" icon={Play} iconClassName="fill-current" onClick={() => onTrainAgain(liveWorkout)}>
          {t('Refaire', 'Repeat')}
        </Button>
      </div>

      {(liveWorkout.notes || liveWorkout.checkIn) && (
        <BentoBox span={2} className="p-4">
          <div className="space-y-3" data-workout-notes="true">
            {liveWorkout.notes && (
              <p className="flex gap-2.5 text-body-large whitespace-pre-line text-on-surface">
                <MessageSquareText className="mt-1 h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0 break-words">{liveWorkout.notes}</span>
              </p>
            )}
            {liveWorkout.checkIn && (
              <div className="flex flex-wrap gap-2">
                {CHECK_IN_SCALES.filter((s) => liveWorkout.checkIn?.[s.key] !== undefined).map((s) => (
                  <span
                    key={s.key}
                    className="rounded-full bg-secondary-container px-3 py-1 text-label-large text-on-secondary-container"
                  >
                    {lang === 'en' ? s.label[1] : s.label[0]} · {checkInMark(s.key, liveWorkout.checkIn?.[s.key] ?? 50, lang)}
                  </span>
                ))}
              </div>
            )}
          </div>
        </BentoBox>
      )}
      {/* Résumé : carte musculaire + chiffres clés */}
      <BentoBox span={2} className="space-y-4 p-4">
        <CardHeader
          title={t('Résumé', 'Summary')}
          actions={
            <>
              <Badge icon={Clock}>{formatDurationMinutes(totals.durationMinutes)}</Badge>
              {settings.showCaloriesCalculation && liveWorkout.kcal && (
                <Badge icon={Flame} tone="warning">{liveWorkout.kcal} kcal</Badge>
              )}
            </>
          }
        />

        <div className="grid grid-cols-2 items-center gap-3 px-1">
          <StrengthLogBodySvg
            side="front"
            getMuscleFill={(m) => muscleFillMap.get(m) ?? themeColor('outline-variant')}
            selectedMuscle={selectedMuscle}
            onSelectMuscle={(m) =>
              setSelectedMuscle((prev) => (prev === m ? null : m))
            }
            className="mx-auto w-[90%]"
          />
          <StrengthLogBodySvg
            side="back"
            getMuscleFill={(m) => muscleFillMap.get(m) ?? themeColor('outline-variant')}
            selectedMuscle={selectedMuscle}
            onSelectMuscle={(m) =>
              setSelectedMuscle((prev) => (prev === m ? null : m))
            }
            className="mx-auto w-[90%]"
          />
        </div>

        {selectedMuscle && (
          <div className="flex items-center justify-between gap-3 rounded-m3-large bg-secondary-container px-4 py-3 text-on-secondary-container">
            <span className="text-title-small-emphasized">{getMuscleLabel(selectedMuscle, lang)}</span>
            <span className="text-body-medium">
              {selectedMuscleItem
                ? `${selectedMuscleItem.primarySets} ${t('séries princ.', 'primary sets')} · ${selectedMuscleItem.secondarySets} ${t('sec.', 'sec.')}`
                : t('Non sollicité', 'Not worked')}
            </span>
          </div>
        )}

        <StatGrid
          columns={3}
          items={[
            { key: 'exercises', label: t('Exercices', 'Exercises'), value: totals.exercisesCount },
            { key: 'sets', label: t('Séries', 'Sets'), value: totals.sets },
            { key: 'reps', label: 'Reps', value: totals.reps },
            {
              key: 'volume',
              label: 'Volume',
              value:
                totals.liftedKg >= 10000 ? (
                  <>{formatFrenchNumber(Math.round(totals.liftedKg / 100) / 10)} <Unit>t</Unit></>
                ) : (
                  <>{formatFrenchNumber(totals.liftedKg)} <Unit>kg</Unit></>
                ),
            },
            { key: 'heaviest', label: t('Plus lourd', 'Heaviest'), value: <>{formatFrenchNumber(totals.heaviestKg)} <Unit>kg</Unit></> },
            { key: 'average', label: t('Moyenne', 'Average'), value: <>{formatFrenchNumber(totals.averageWeightKg)} <Unit>kg</Unit></> },
          ]}
        />
      </BentoBox>

      {/* Records battus pendant la séance */}
      {highlights.length > 0 && (
        <section className="space-y-2">
          <SectionHeader
            title={t('Records battus', 'Records broken')}
            subtitle={t('Temps forts de cette séance', 'Highlights of this workout')}
          />
          <div className="m3-list">
            {highlights.map((pr, idx) => (
              <ListItem
                key={`${pr.exerciseId}-${idx}`}
                leading={
                  <MaterialShape shape="sunny" fill="fill-tertiary-container" className="h-10 w-10 text-on-tertiary-container">
                    <Trophy className="h-5 w-5" />
                  </MaterialShape>
                }
                headline={<span className="line-clamp-2">{pr.exerciseName}</span>}
                trailing={<span className="text-title-medium-emphasized tabular-nums text-on-surface">{pr.valueLabel}</span>}
              />
            ))}
          </div>
        </section>
      )}

      {/* Détail des exercices & séries */}
      <section className="space-y-3">
        <SectionHeader title={t('Détail des séries', 'Set details')} />
        {groupSupersetBlocks(liveWorkout.entries).map((block) => {
          const cards = liveWorkout.entries
            .slice(block.start, block.start + block.count)
            .map((entry, k) => {
              const def = getExerciseById(entry.exerciseId)
              if (!def) return null
              return (
                // Index too: the same exercise can be in a workout twice.
                <BentoBox key={`${entry.exerciseId}-${block.start + k}`} span={2} className="space-y-3 p-2 pt-4">
                  <div className="flex items-start justify-between gap-2 px-2">
                    <p className="text-title-medium-emphasized text-on-surface">{def.name}</p>
                    {entry.note && <Badge className="max-w-[55%] truncate">{entry.note}</Badge>}
                  </div>
                  <div className="m3-list m3-list-high">
                    {entry.sets.map((s, idx) => (
                      <SetRow
                        key={s.id}
                        index={idx + 1}
                        weightKg={s.weightKg}
                        reps={s.reps}
                        setType={s.setType}
                        rir={s.rir}
                        note={s.note}
                        supporting={`1RM ~${estimateOneRepMax(s.weightKg, s.reps)} kg`}
                      />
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
      </section>

      <ShareWorkoutCardDrawer
        open={shareOpen}
        onOpenChange={setShareOpen}
        workout={liveWorkout}
      />
    </div>
  )
}
