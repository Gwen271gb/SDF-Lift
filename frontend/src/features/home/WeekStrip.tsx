import { useState } from 'react'
import {
  Check,
  Eye,
  MoreVertical,
  Pencil,
  Play,
  Share2,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { BentoBox } from '@/components/ui/BentoBox'
import { getExerciseById } from '@/data/exerciseCatalog'
import { WeekCalendar } from '@/components/workout/WeekCalendar'
import { WorkoutAvatar } from '@/components/workout/WorkoutAvatar'
import { ShareWorkoutCardDrawer } from '@/features/logbook/ShareWorkoutCardDrawer'
import { useI18n } from '@/lib/i18n'
import { useAppData } from '@/store/AppDataContext'
import type { LoggedWorkout } from '@/types/workout'
import { ActionItem, ActionSheet } from '@/components/ui/ActionSheet'
import { IconButton } from '@/components/ui/IconButton'

interface WeekStripProps {
  onSelectLoggedWorkout: (workout: LoggedWorkout) => void
  onTrainAgain?: (workout: LoggedWorkout) => void
  variant?: 'card' | 'embedded'
}

export function WeekStrip({
  onSelectLoggedWorkout,
  onTrainAgain,
  variant = 'card',
}: WeekStripProps) {
  const {
    logs,
    settings,
    referenceNow,
    deleteLoggedWorkout,
    restoreLoggedWorkout,
    startEditingLoggedWorkout,
  } = useAppData()
  const { t } = useI18n()
  const [menuWorkout, setMenuWorkout] = useState<LoggedWorkout | null>(null)
  const [shareWorkout, setShareWorkout] = useState<LoggedWorkout | null>(null)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)

  const exercisesPreview = (workout: LoggedWorkout) =>
    workout.entries.map((e) => getExerciseById(e.exerciseId)?.name ?? e.exerciseId).join(', ')

  const inner = (
    <div className="space-y-3">
      <WeekCalendar
        items={logs}
        referenceNow={referenceNow}
        weekStartsOn={settings.weekStartsOn}
        selectedKey={selectedKey}
        onSelectedKeyChange={setSelectedKey}
      >
        {(day) => {
          const workout = day.items[0]
          if (!workout) return null
          return (
            <div className="flex w-full items-center gap-3 rounded-[28px] bg-surface-container-high py-3 pr-2 pl-3">
              <button
                type="button"
                onClick={() => onSelectLoggedWorkout(workout)}
                className="flex min-w-0 flex-1 items-center gap-3.5 text-left transition-transform active:scale-[0.99]"
              >
                <WorkoutAvatar
                  shapeKey={workout.templateId ?? workout.title}
                  name={workout.title}
                  colorId={workout.colorId}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-title-medium-emphasized text-on-surface">
                    {workout.title}
                  </span>
                  <span className="block truncate text-body-medium text-on-surface-variant">
                    {exercisesPreview(workout)}
                  </span>
                </span>
              </button>
              <span
                className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-success-container px-2.5 text-label-large-emphasized text-on-success-container"
                aria-label={t('Séance faite', 'Workout done')}
              >
                <Check className="h-4 w-4" strokeWidth={2.6} />
              </span>
              <IconButton
                variant="tonal"
                size="sm"
                icon={MoreVertical}
                label={t('Options de la séance', 'Workout options')}
                onClick={() => setMenuWorkout(workout)}
              />
            </div>
          )
        }}
      </WeekCalendar>

      {/* Menu contextuel ⋮ de la séance du jour */}
      <ActionSheet
        open={Boolean(menuWorkout)}
        onOpenChange={(open) => {
          if (!open) setMenuWorkout(null)
        }}
        title={menuWorkout?.title ?? ''}
        description={
          menuWorkout
            ? `${menuWorkout.entries.length} ${t('exercices', 'exercises')} · ${menuWorkout.durationMinutes} min`
            : undefined
        }
      >
        {menuWorkout && (
          <>
            <ActionItem
              icon={Eye}
              label={t('Voir le détail', 'View details')}
              onClick={() => {
                const target = menuWorkout
                setMenuWorkout(null)
                onSelectLoggedWorkout(target)
              }}
            />
            {onTrainAgain && (
              <ActionItem
                icon={Play}
                tone="success"
                label={t('Refaire cette séance', 'Repeat this workout')}
                onClick={() => {
                  const target = menuWorkout
                  setMenuWorkout(null)
                  onTrainAgain(target)
                }}
              />
            )}
            <ActionItem
              icon={Share2}
              label={t('Partager le résumé', 'Share summary')}
              onClick={() => {
                const target = menuWorkout
                setMenuWorkout(null)
                setShareWorkout(target)
              }}
            />
            <ActionItem
              icon={Pencil}
              label={t('Modifier la séance', 'Edit workout')}
              onClick={() => {
                const target = menuWorkout
                setMenuWorkout(null)
                if (!startEditingLoggedWorkout(target.id)) {
                  toast.error(
                    t(
                      'Termine ou abandonne la séance en cours avant de modifier celle-ci',
                      'Finish or discard the active workout before editing this one',
                    ),
                  )
                }
              }}
            />
            <ActionItem
              destructive
              icon={Trash2}
              label={t('Supprimer du journal', 'Delete workout')}
              onClick={() => {
                const deleted = menuWorkout
                deleteLoggedWorkout(deleted.id)
                setMenuWorkout(null)
                toast.success(
                  t('Séance supprimée du journal', 'Workout deleted from log'),
                  {
                    duration: 6000,
                    action: {
                      label: t('Annuler', 'Undo'),
                      onClick: () => restoreLoggedWorkout(deleted),
                    },
                  },
                )
              }}
            />
          </>
        )}
      </ActionSheet>

      {shareWorkout && (
        <ShareWorkoutCardDrawer
          open={Boolean(shareWorkout)}
          onOpenChange={(open) => {
            if (!open) setShareWorkout(null)
          }}
          workout={shareWorkout}
        />
      )}
    </div>
  )

  if (variant === 'embedded') {
    return inner
  }

  return (
    <BentoBox span={2} className="p-4">
      {inner}
    </BentoBox>
  )
}
