import { useMemo, useState } from 'react'
import { Check, CircleHelp, Clock, Heart, Pencil, Play, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { PageHeader } from '@/components/ui/PageHeader'
import { getExerciseById } from '@/data/exerciseCatalog'
import { getWorkoutColorHex } from '@/data/workoutColors'
import { ExerciseDetailView } from '@/features/stats/ExerciseDetailView'
import { StrengthLogBodySvg, type BodyMuscleId } from '@/features/stats/StrengthLogBodySvg'
import { useI18n } from '@/lib/i18n'
import { formatPreviewDuration, templatePreviewStats, type PreviewExercise } from '@/lib/templatePreview'
import { formatFrenchNumber } from '@/lib/utils'
import { buildDraftSetsFromHistory, useAppData } from '@/store/AppDataContext'
import { MUSCLE_HEAT } from '@/theme/dataColors'
import type { WorkoutTemplate } from '@/types/workout'

interface Props {
  template: WorkoutTemplate
  onBack: () => void
  onStart: (tpl: WorkoutTemplate) => void
  onEdit: (tpl: WorkoutTemplate) => void
}

/**
 * Preview of a workout before starting it (Programs > My workouts): muscles
 * worked, counts, estimated time and the sets it will start with.
 */
export function TemplatePreviewView({ template, onBack, onStart, onEdit }: Props) {
  const { logs, settings, activeSession, setActiveSessionOpen, toggleFavoriteTemplate } = useAppData()
  const { t, lang } = useI18n()
  const [inspect, setInspect] = useState<string | null>(null)
  const [confirmReplace, setConfirmReplace] = useState(false)

  const exercises: PreviewExercise[] = useMemo(
    () =>
      template.exerciseIds.map((exId, i, ids) => ({
        exerciseId: exId,
        sets: buildDraftSetsFromHistory(
          logs,
          exId,
          template.targetSetsPerExercise?.[exId] ?? 3,
          template.overloadByExercise?.[exId] ?? settings.defaultOverload,
          ids.slice(0, i).filter((id) => id === exId).length,
        ).map((s) => ({ weightKg: s.weightKg, reps: s.reps, warmup: s.setType === 'warmup' || Boolean(s.isWarmup) })),
      })),
    [template, logs, settings.defaultOverload],
  )
  const stats = useMemo(
    () =>
      templatePreviewStats({
        templateId: template.id,
        exercises,
        logs,
        muscles: (id) => {
          const def = getExerciseById(id)
          return def ? { primary: def.primaryMuscles, secondary: def.secondaryMuscles } : undefined
        },
        restSeconds: (id) => settings.restSecondsByExercise?.[id] ?? settings.defaultRestSeconds,
        secondaryWeight: settings.secondaryMuscleWeight ?? 0.5,
      }),
    // `lang`: names and the catalog follow the language.
    [template.id, exercises, logs, settings.restSecondsByExercise, settings.defaultRestSeconds, settings.secondaryMuscleWeight, lang],
  )

  if (inspect) {
    return <ExerciseDetailView exerciseId={inspect} initialTab="about" onBack={() => setInspect(null)} />
  }

  const sameRunning = activeSession && !activeSession.editingLogId && activeSession.templateId === template.id
  const otherRunning = activeSession && !sameRunning
  const fill = (m: BodyMuscleId) => MUSCLE_HEAT[stats.muscleLevels[m] ?? 0]

  const start = () => {
    if (sameRunning) {
      setActiveSessionOpen(true)
      return
    }
    if (otherRunning && !confirmReplace) {
      setConfirmReplace(true)
      return
    }
    onStart(template)
  }

  return (
    <div className="space-y-4 pb-6" data-template-preview="true">
      <PageHeader
        title=""
        onBack={onBack}
        actions={
          <>
            <IconButton
              icon={Heart}
              selected={template.favorite}
              iconClassName={template.favorite ? 'fill-current' : undefined}
              label={t('Basculer favori', 'Toggle favorite')}
              onClick={() => toggleFavoriteTemplate(template.id)}
            />
            <IconButton icon={Pencil} label={t('Modifier le workout', 'Edit workout')} onClick={() => onEdit(template)} />
          </>
        }
      />

      {/* Hero: muscles worked, name and counts */}
      <section className="rounded-[28px] bg-surface-container p-4">
        <div className="flex items-center gap-4">
          <div className="grid w-[46%] shrink-0 grid-cols-2 gap-1" aria-hidden="true">
            <StrengthLogBodySvg side="front" getMuscleFill={fill} selectedMuscle={null} onSelectMuscle={() => {}} />
            <StrengthLogBodySvg side="back" getMuscleFill={fill} selectedMuscle={null} onSelectMuscle={() => {}} />
          </div>
          <div className="min-w-0 flex-1">
            {stats.timesDone > 0 && (
              <p className="mb-1 flex items-center gap-1 text-label-large-emphasized text-success">
                <Check className="h-4 w-4" strokeWidth={2.6} />
                <span className="tabular-nums">× {stats.timesDone}</span>
              </p>
            )}
            <h1 className="flex items-start gap-2 text-headline-small-emphasized text-on-surface">
              <span
                className="mt-2 h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: getWorkoutColorHex(template.colorId) }}
              />
              <span className="min-w-0 break-words">{template.name}</span>
            </h1>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 text-center">
          <Stat value={stats.exerciseCount} label={t('Exercices', 'Exercises')} />
          <Stat value={stats.repCount} label="Reps" />
          <Stat value={stats.setCount} label={t('Séries', 'Sets')} />
        </div>
      </section>

      {otherRunning && confirmReplace && (
        <div className="rounded-[24px] bg-error-container p-4 text-on-error-container">
          <p className="text-body-medium">
            {t(
              `La séance « ${activeSession.title} » est en cours. La démarrer quand même l’abandonnera.`,
              `"${activeSession.title}" is in progress. Starting this one will discard it.`,
            )}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="tonal" icon={RotateCcw} onClick={() => setActiveSessionOpen(true)}>
              {t('Reprendre la séance en cours', 'Resume current workout')}
            </Button>
            <Button size="sm" variant="error" onClick={() => onStart(template)}>
              {t('Remplacer', 'Replace')}
            </Button>
          </div>
        </div>
      )}

      <div className="flex items-center gap-3">
        <Button size="md" icon={sameRunning ? RotateCcw : Play} className="min-w-0 flex-1" onClick={start} data-haptic="confirm">
          {sameRunning ? t('Reprendre la séance', 'Resume workout') : t('Démarrer la séance', 'Start workout')}
        </Button>
        <span
          className="flex h-14 shrink-0 items-center gap-1.5 rounded-full bg-surface-container-high px-4 text-label-large-emphasized text-on-surface tabular-nums"
          title={t('Durée estimée', 'Estimated time')}
        >
          {formatPreviewDuration(stats.estimatedMinutes)}
          <Clock className="h-4 w-4 text-primary" />
        </span>
      </div>

      {/* The sets it will start with */}
      <div className="space-y-3">
        {exercises.map((ex, exIdx) => {
          const def = getExerciseById(ex.exerciseId)
          let working = 0
          return (
            <section key={`${ex.exerciseId}-${exIdx}`} className="overflow-hidden rounded-[24px] bg-surface-container">
              <header className="flex items-center justify-between gap-2 py-2 pr-2 pl-4">
                <h2 className="min-w-0 truncate text-title-medium-emphasized text-on-surface">
                  {def?.name ?? ex.exerciseId}
                </h2>
                <IconButton
                  icon={CircleHelp}
                  size="sm"
                  label={t(`À propos de ${def?.name ?? ''}`, `About ${def?.name ?? ''}`)}
                  onClick={() => setInspect(ex.exerciseId)}
                />
              </header>
              <ul className="divide-y divide-outline-variant/40">
                {ex.sets.map((s, i) => {
                  if (!s.warmup) working += 1
                  return (
                    <li key={i} className="grid grid-cols-[2.5rem_1fr_1fr] items-center px-4 py-2.5 tabular-nums">
                      <span className="text-label-large-emphasized text-on-surface-variant">
                        {s.warmup ? t('Éch.', 'W') : working}
                      </span>
                      <span className="text-body-large text-on-surface">
                        {formatFrenchNumber(s.weightKg)} <span className="text-label-small text-on-surface-variant">kg</span>
                      </span>
                      <span className="text-body-large text-on-surface">
                        {s.reps} <span className="text-label-small text-on-surface-variant">reps</span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <p className="text-title-large-emphasized text-on-surface tabular-nums">{value}</p>
      <p className="text-label-medium text-on-surface-variant">{label}</p>
    </div>
  )
}
