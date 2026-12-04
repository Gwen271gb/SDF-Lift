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
import { ShareWorkoutCardDrawer } from '@/features/logbook/ShareWorkoutCardDrawer'
import { toLocalIso } from '@/lib/clock'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { LoggedWorkout } from '@/types/workout'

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
              className="flex flex-col items-center gap-1 rounded-2xl py-0.5 transition-colors"
            >
              <span className="text-[10px] font-medium tracking-wider text-zinc-500">
                {day.shortLabel}
              </span>
              <span
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-semibold tabular-nums transition-colors',
                  isSelected
                    ? 'bg-white text-black'
                    : day.isToday
                      ? 'bg-white/12 text-white'
                      : 'text-zinc-300',
                )}
              >
                {day.dayNumber}
              </span>
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: dotColor }}
              />
            </button>
          )
        })}
      </div>

      {activeDay?.workout && (
        <div className="relative flex w-full items-center justify-between overflow-hidden rounded-[16px] border border-white/[0.06] bg-black/45 py-2 pr-1.5 pl-4">
          <span
            aria-hidden="true"
            className="absolute top-0 bottom-0 left-0 w-[3.5px]"
            style={{
              backgroundColor: getWorkoutColorHex(activeDay.workout.colorId),
            }}
          />
          <button
            type="button"
            onClick={() => onSelectLoggedWorkout(activeDay.workout!)}
            className="min-w-0 flex-1 py-0.5 pr-2 text-left transition-transform active:scale-[0.99]"
          >
            <p className="truncate text-[14px] font-semibold text-white">
              {activeDay.workout.title}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-zinc-500">
              {activeExercisesPreview}
            </p>
          </button>
          <div className="flex shrink-0 items-center gap-0.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
              <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
            </span>
            <button
              type="button"
              onClick={() => setMenuWorkout(activeDay.workout!)}
              aria-label={t('Options de la séance', 'Workout options')}
              className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-white active:scale-90"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Menu contextuel ⋮ de la séance du jour */}
      {menuWorkout && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-md"
          onClick={() => setMenuWorkout(null)}
        >
          <div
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
            <button
              type="button"
              onClick={() => {
                const target = menuWorkout
                setMenuWorkout(null)
                onSelectLoggedWorkout(target)
              }}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm text-white hover:bg-white/[0.04]"
            >
              <Eye className="h-4 w-4 text-zinc-300" />
              {t('Voir le détail', 'View details')}
            </button>
            {onTrainAgain && (
              <button
                type="button"
                onClick={() => {
                  const target = menuWorkout
                  setMenuWorkout(null)
                  onTrainAgain(target)
                }}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm text-white hover:bg-white/[0.04]"
              >
                <Play className="h-4 w-4 text-emerald-400" />
                {t('Refaire cette séance', 'Repeat this workout')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const target = menuWorkout
                setMenuWorkout(null)
                setShareWorkout(target)
              }}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm text-white hover:bg-white/[0.04]"
            >
              <Share2 className="h-4 w-4 text-zinc-300" />
              {t('Partager le résumé', 'Share summary')}
            </button>
            <button
              type="button"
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
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm text-white hover:bg-white/[0.04]"
            >
              <Pencil className="h-4 w-4 text-zinc-300" />
              {t('Modifier la séance', 'Edit workout')}
            </button>
            <button
              type="button"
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
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm text-rose-400 hover:bg-white/[0.04]"
            >
              <Trash2 className="h-4 w-4" />
              {t('Supprimer du journal', 'Delete workout')}
            </button>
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
