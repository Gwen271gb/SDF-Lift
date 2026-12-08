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
import { cn, formatFrenchNumber } from '@/lib/utils'
import { buildDraftSetsFromHistory, useAppData } from '@/store/AppDataContext'
import type { WorkoutTemplate } from '@/types/workout'
import {
  formatPreviewDuration,
  templatePreviewStats,
  type PreviewExercise,
} from '../../../../src/lib/templatePreview'

/** Same ramp as the Bento muscle heatmap (grey → red). */
const HEAT = ['#2a2a30', '#f2b8b5', '#f18c86', '#ee5f56', '#df423a']

interface Props {
  template: WorkoutTemplate
  onBack: () => void
  onStart: (tpl: WorkoutTemplate) => void
  onEdit: (tpl: WorkoutTemplate) => void
}

/**
 * Preview of a workout before starting it (Programs > Workouts): muscles
 * worked, counts, estimated time and the sets it will start with.
 */
export function TemplatePreviewView({ template, onBack, onStart, onEdit }: Props) {
  const { logs, settings, activeSession, setActiveSessionOpen, toggleFavoriteTemplate } = useAppData()
  const { t, lang } = useI18n()
  const [inspect, setInspect] = useState<string | null>(null)
  const [confirmReplace, setConfirmReplace] = useState(false)

  const exercises: PreviewExercise[] = useMemo(
    () =>
      template.exerciseIds.map((exId) => ({
        exerciseId: exId,
        sets: buildDraftSetsFromHistory(
          logs,
          exId,
          template.targetSetsPerExercise?.[exId] ?? 3,
          template.overloadByExercise?.[exId] ?? settings.defaultOverload,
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
    // `lang`: the catalog follows the language.
    [template.id, exercises, logs, settings.restSecondsByExercise, settings.defaultRestSeconds, settings.secondaryMuscleWeight, lang],
  )

  if (inspect) {
    return <ExerciseDetailView exerciseId={inspect} initialTab="about" onBack={() => setInspect(null)} />
  }

  const sameRunning = activeSession && !activeSession.editingLogId && activeSession.templateId === template.id
  const otherRunning = activeSession && !sameRunning
  const fill = (m: BodyMuscleId) => HEAT[stats.muscleLevels[m] ?? 0]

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
              size="md"
              iconClassName={cn(template.favorite && 'fill-white')}
              label={t('Basculer favori', 'Toggle favorite')}
              onClick={() => toggleFavoriteTemplate(template.id)}
            />
            <IconButton
              icon={Pencil}
              size="md"
              label={t('Modifier le workout', 'Edit workout')}
              onClick={() => onEdit(template)}
            />
          </>
        }
      />

      {/* Hero: muscles worked, name and counts */}
      <section className="bento-surface rounded-[22px] p-4">
        <div className="flex items-center gap-4">
          <div className="grid w-[46%] shrink-0 grid-cols-2 gap-1" aria-hidden="true">
            <StrengthLogBodySvg side="front" getMuscleFill={fill} selectedMuscle={null} onSelectMuscle={() => {}} />
            <StrengthLogBodySvg side="back" getMuscleFill={fill} selectedMuscle={null} onSelectMuscle={() => {}} />
          </div>
          <div className="min-w-0 flex-1">
            {stats.timesDone > 0 && (
              <p className="mb-1 flex items-center gap-1 text-xs font-semibold text-emerald-400">
                <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                <span className="tabular-nums">× {stats.timesDone}</span>
              </p>
            )}
            <h1 className="flex items-start gap-2 text-[22px] leading-tight font-bold tracking-tight text-white">
              <span
                className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: getWorkoutColorHex(template.colorId) }}
              />
              <span className="min-w-0 break-words">{template.name}</span>
            </h1>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 border-t border-white/[0.06] pt-3 text-center">
          <Stat value={stats.exerciseCount} label={t('Exercices', 'Exercises')} />
          <Stat value={stats.repCount} label="Reps" />
          <Stat value={stats.setCount} label={t('Séries', 'Sets')} />
        </div>
      </section>

      {otherRunning && confirmReplace && (
        <div className="rounded-[18px] border border-rose-500/30 bg-rose-500/10 p-4">
          <p className="text-[13px] text-rose-200">
            {t(
              `La séance « ${activeSession.title} » est en cours. La démarrer quand même l’abandonnera.`,
              `"${activeSession.title}" is in progress. Starting this one will discard it.`,
            )}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => setActiveSessionOpen(true)}>
              {t('Reprendre la séance en cours', 'Resume current workout')}
            </Button>
            <Button size="sm" variant="danger" onClick={() => onStart(template)}>
              {t('Remplacer', 'Replace')}
            </Button>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2.5">
        <Button size="xl" icon={sameRunning ? RotateCcw : Play} className="flex-1" onClick={start} data-haptic="confirm">
          {sameRunning ? t('Reprendre la séance', 'Resume workout') : t('Démarrer la séance', 'Start workout')}
        </Button>
        <span
          className="flex h-14 shrink-0 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#18181b] px-4 text-sm font-semibold text-white tabular-nums"
          title={t('Durée estimée', 'Estimated time')}
        >
          {formatPreviewDuration(stats.estimatedMinutes)}
          <Clock className="h-4 w-4 text-zinc-400" />
        </span>
      </div>

      {/* The sets it will start with */}
      <div className="space-y-2.5">
        {exercises.map((ex) => {
          const def = getExerciseById(ex.exerciseId)
          let working = 0
          return (
            <section key={ex.exerciseId} className="bento-surface overflow-hidden rounded-[18px]">
              <header className="flex items-center justify-between gap-2 py-2 pr-2 pl-4">
                <h2 className="min-w-0 truncate text-[15px] font-semibold text-white">
                  {def?.name ?? ex.exerciseId}
                </h2>
                <IconButton
                  icon={CircleHelp}
                  variant="plain"
                  size="sm"
                  label={t(`À propos de ${def?.name ?? ''}`, `About ${def?.name ?? ''}`)}
                  onClick={() => setInspect(ex.exerciseId)}
                />
              </header>
              <ul className="divide-y divide-white/[0.05] border-t border-white/[0.05]">
                {ex.sets.map((s, i) => {
                  if (!s.warmup) working += 1
                  return (
                    <li key={i} className="grid grid-cols-[2.5rem_1fr_1fr] items-center px-4 py-2 tabular-nums">
                      <span className="text-xs font-semibold text-zinc-500">
                        {s.warmup ? t('Éch.', 'W') : working}
                      </span>
                      <span className="text-sm text-white">
                        {formatFrenchNumber(s.weightKg)} <span className="text-[11px] text-zinc-500">kg</span>
                      </span>
                      <span className="text-sm text-white">
                        {s.reps} <span className="text-[11px] text-zinc-500">reps</span>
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
      <p className="text-[20px] font-bold text-white tabular-nums">{value}</p>
      <p className="text-[11px] text-zinc-500">{label}</p>
    </div>
  )
}
