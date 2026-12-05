import { useMemo, useState } from 'react'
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
import { WorkoutAvatar } from '@/components/workout/WorkoutAvatar'
import { ShareWorkoutCardDrawer } from '@/features/logbook/ShareWorkoutCardDrawer'
import { toLocalIso } from '@/lib/clock'
import { useI18n } from '@/lib/i18n'
import { MaterialShape } from '@/components/ui/MaterialShape'
import { cn } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { LoggedWorkout } from '@/types/workout'
import { IconButton } from '@/components/ui/IconButton'
import { MenuItem } from '@/components/ui/MenuItem'

interface WeekStripProps {
  onSelectLoggedWorkout: (workout: LoggedWorkout) => void
  onTrainAgain?: (workout: LoggedWorkout) => void
  variant?: 'card' | 'embedded'
}

const SHORT_WEEKDAYS_MON_FR = ['LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM', 'DIM']
const SHORT_WEEKDAYS_SUN_FR = ['DIM', 'LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM']
const SHORT_WEEKDAYS_MON_EN = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']
const SHORT_WEEKDAYS_SUN_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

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
  const { t, isEn } = useI18n()
  const [menuWorkout, setMenuWorkout] = useState<LoggedWorkout | null>(null)
  const [shareWorkout, setShareWorkout] = useState<LoggedWorkout | null>(null)

  const weekDays = useMemo(() => {
    const ref = new Date(referenceNow)
    ref.setHours(0, 0, 0, 0)
    const isSundayStart = settings.weekStartsOn === 'sunday'
    const dow = isSundayStart ? ref.getDay() : (ref.getDay() + 6) % 7
    const startOfWeek = new Date(ref)
    startOfWeek.setDate(ref.getDate() - dow)
    const labels = isEn
      ? isSundayStart
        ? SHORT_WEEKDAYS_SUN_EN
        : SHORT_WEEKDAYS_MON_EN
      : isSundayStart
        ? SHORT_WEEKDAYS_SUN_FR
        : SHORT_WEEKDAYS_MON_FR

    // Clé locale (toISOString passerait en UTC et décalerait le jour la nuit)
    const todayKey = toLocalIso(referenceNow).slice(0, 10)

    return labels.map((shortLabel, idx) => {
      const d = new Date(startOfWeek)
      d.setDate(startOfWeek.getDate() + idx)
      const yyyy = d.getFullYear()
      const mm = String(d.getMonth() + 1).padStart(2, '0')
      const dd = String(d.getDate()).padStart(2, '0')
      const dateKey = `${yyyy}-${mm}-${dd}`
      const workout = logs.find((l) => l.startedAt.startsWith(dateKey))
      return {
        key: dateKey,
        shortLabel,
        dayNumber: d.getDate(),
        isToday: dateKey === todayKey,
        workout,
      }
    })
  }, [logs, referenceNow, settings.weekStartsOn, isEn])

  const defaultKey =
    weekDays.find((d) => d.isToday && d.workout)?.key ??
    [...weekDays].reverse().find((d) => d.workout)?.key ??
    weekDays.find((d) => d.isToday)?.key ??
    weekDays[0]?.key

  const [selectedKey, setSelectedKey] = useState(defaultKey)

  const activeDay =
    weekDays.find((d) => d.key === selectedKey) ?? weekDays[0]

  const activeExercisesPreview = useMemo(() => {
    if (!activeDay?.workout) return ''
    return activeDay.workout.entries
      .map((e) => getExerciseById(e.exerciseId)?.name ?? e.exerciseId)
      .join(', ')
  }, [activeDay, isEn])

  const inner = (
    <div className="space-y-3">
      <div className="grid grid-cols-7 gap-0.5">
        {weekDays.map((day) => {
          const isSelected = day.key === activeDay?.key
          const dotColor = day.workout
            ? getWorkoutColorHex(day.workout.colorId)
            : 'transparent'

          return (
            <button
              key={day.key}
              type="button"
              onClick={() => setSelectedKey(day.key)}
              className="flex flex-col items-center gap-1.5 rounded-2xl py-0.5"
            >
              <span className="text-label-medium text-on-surface-variant">
                {day.shortLabel}
              </span>
              <MaterialShape
                shape={isSelected ? 'cookie9' : 'circle'}
                rotate={isSelected ? 40 : 0}
                fill={
                  isSelected
                    ? 'fill-primary'
                    : day.isToday
                      ? 'fill-surface-container-highest'
                      : 'fill-transparent'
                }
                className={cn(
                  'h-10 w-10 text-title-medium-emphasized tabular-nums',
                  isSelected ? 'text-on-primary' : 'text-on-surface',
                )}
              >
                {day.dayNumber}
              </MaterialShape>
              <span
                className="h-1.5 w-4 rounded-full"
                style={{ backgroundColor: dotColor }}
              />
            </button>
          )
        })}
      </div>

      {activeDay?.workout && (
        <div className="flex w-full items-center gap-3 rounded-[28px] bg-surface-container-high py-3 pr-2 pl-3">
          <button
            type="button"
            onClick={() => onSelectLoggedWorkout(activeDay.workout!)}
            className="flex min-w-0 flex-1 items-center gap-3.5 text-left transition-transform active:scale-[0.99]"
          >
            <WorkoutAvatar
              shapeKey={activeDay.workout.templateId ?? activeDay.workout.title}
              name={activeDay.workout.title}
              colorId={activeDay.workout.colorId}
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-title-medium-emphasized text-on-surface">
                {activeDay.workout.title}
              </span>
              <span className="block truncate text-body-medium text-on-surface-variant">
                {activeExercisesPreview}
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
            onClick={() => setMenuWorkout(activeDay.workout!)}
          />
        </div>
      )}

      {/* Menu contextuel ⋮ de la séance du jour */}
      {menuWorkout && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/75 px-4 backdrop-blur-md"
          onClick={() => setMenuWorkout(null)}
        >
          <div
            className="m3-menu w-full max-w-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3">
              <p className="truncate text-body-medium font-bold text-on-surface">
                {menuWorkout.title}
              </p>
              <p className="text-label-small text-outline">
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
                iconClassName="text-success"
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
