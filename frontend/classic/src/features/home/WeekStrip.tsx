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
import { getWorkoutColorHex } from '@/data/workoutColors'
import { WeekCalendar } from '@/components/workout/WeekCalendar'
import { ShareWorkoutCardDrawer } from '@/features/logbook/ShareWorkoutCardDrawer'
import { useI18n } from '@/lib/i18n'
import { useAppData } from '@/store/AppDataContext'
import type { LoggedWorkout } from '@/types/workout'
import { IconButton } from '@/components/ui/IconButton'
import { MenuItem } from '@/components/ui/MenuItem'
import { useOverlayDismiss } from '@/components/ui/useOverlayDismiss'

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
  useOverlayDismiss(Boolean(menuWorkout), () => setMenuWorkout(null))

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
            <div className="relative flex w-full items-center justify-between overflow-hidden rounded-[16px] border border-white/[0.06] bg-black/45 py-2 pr-1.5 pl-4">
              <span
                aria-hidden="true"
                className="absolute top-0 bottom-0 left-0 w-[3.5px]"
                style={{ backgroundColor: getWorkoutColorHex(workout.colorId) }}
              />
              <button
                type="button"
                onClick={() => onSelectLoggedWorkout(workout)}
                className="min-w-0 flex-1 py-0.5 pr-2 text-left transition-transform active:scale-[0.99]"
              >
                <p className="truncate text-[14px] font-semibold text-white">{workout.title}</p>
                <p className="mt-0.5 truncate text-[11px] text-zinc-500">{exercisesPreview(workout)}</p>
              </button>
              <div className="flex shrink-0 items-center gap-0.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                  <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
                </span>
                <IconButton
                  variant="plain"
                  size="sm"
                  icon={MoreVertical}
                  className="text-zinc-500 hover:bg-white/[0.06]"
                  label={t('Options de la séance', 'Workout options')}
                  onClick={() => setMenuWorkout(workout)}
                />
              </div>
            </div>
          )
        }}
      </WeekCalendar>

      {/* Menu contextuel ⋮ de la séance du jour */}
      {menuWorkout && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-md"
          onClick={() => setMenuWorkout(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={menuWorkout.title}
            className="bento-surface w-full max-w-sm divide-y divide-white/[0.06] overflow-hidden rounded-[24px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3">
              <p className="truncate text-sm font-bold text-white">
                {menuWorkout.title}
              </p>
              <p className="text-[11px] text-zinc-500">
                {menuWorkout.entries.length}{' '}
                {t('exercices', 'exercises')} · {menuWorkout.durationMinutes} min
              </p>
            </div>
            <MenuItem
              icon={Eye}
              onClick={() => {
                const target = menuWorkout
                setMenuWorkout(null)
                onSelectLoggedWorkout(target)
              }}
            >
              {t('Voir le détail', 'View details')}
            </MenuItem>
            {onTrainAgain && (
              <MenuItem
                icon={Play}
                iconClassName="text-emerald-400"
                onClick={() => {
                  const target = menuWorkout
                  setMenuWorkout(null)
                  onTrainAgain(target)
                }}
              >
                {t('Refaire cette séance', 'Repeat this workout')}
              </MenuItem>
            )}
            <MenuItem
              icon={Share2}
              onClick={() => {
                const target = menuWorkout
                setMenuWorkout(null)
                setShareWorkout(target)
              }}
            >
              {t('Partager le résumé', 'Share summary')}
            </MenuItem>
            <MenuItem
              icon={Pencil}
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
            >
              {t('Modifier la séance', 'Edit workout')}
            </MenuItem>
            <MenuItem
              destructive
              icon={Trash2}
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
            >
              {t('Supprimer du journal', 'Delete workout')}
            </MenuItem>
          </div>
        </div>
      )}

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
