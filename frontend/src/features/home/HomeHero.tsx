import { useMemo } from 'react'
import { Clock3, Dumbbell, Flame, Play, RotateCcw } from 'lucide-react'
import { motion } from 'motion/react'
import { Button } from '@/components/ui/Button'
import { FitText } from '@/components/ui/FitText'
import { IconButton } from '@/components/ui/IconButton'
import { MaterialShape } from '@/components/ui/MaterialShape'
import { filterLogsByPeriod, formatDurationMinutes, sumPeriodKpis } from '@/lib/statsEngine'
import { useI18n } from '@/lib/i18n'
import { formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import { springs } from '@/theme'
import type { LoggedWorkout } from '@/types/workout'

interface HomeHeroProps {
  onStartWorkout?: () => void
  onTrainAgain?: (workout: LoggedWorkout) => void
  onSelectLoggedWorkout: (workout: LoggedWorkout) => void
}

function daysBetween(a: Date, b: Date) {
  const d0 = new Date(a)
  const d1 = new Date(b)
  d0.setHours(0, 0, 0, 0)
  d1.setHours(0, 0, 0, 0)
  return Math.round((d1.getTime() - d0.getTime()) / 86_400_000)
}

/** Consecutive weeks (ending this week or last week) with at least one workout. */
function weekStreak(logs: LoggedWorkout[], now: Date) {
  const weekIndex = (d: Date) => Math.floor((daysBetween(new Date(2000, 0, 3), d)) / 7)
  const weeks = new Set(logs.map((l) => weekIndex(new Date(l.startedAt))))
  let w = weekIndex(now)
  if (!weeks.has(w)) w -= 1
  let n = 0
  while (weeks.has(w)) {
    n += 1
    w -= 1
  }
  return n
}

/**
 * Home hero (M3 Expressive): a big primary-container card with a giant number,
 * a rotating Material shape and a large pill action, followed by shape-backed stats.
 */
export function HomeHero({ onStartWorkout, onTrainAgain, onSelectLoggedWorkout }: HomeHeroProps) {
  const { logs, referenceNow } = useAppData()
  const { t, isEn } = useI18n()

  const data = useMemo(() => {
    const { current } = filterLogsByPeriod(logs, '7d', referenceNow)
    const kpis = sumPeriodKpis(current)
    const last = [...logs].sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0]
    return {
      weekCount: current.length,
      kpis,
      last,
      lastAgo: last ? daysBetween(new Date(last.startedAt), referenceNow) : null,
      streak: weekStreak(logs, referenceNow),
    }
  }, [logs, referenceNow])

  const agoLabel =
    data.lastAgo === null
      ? ''
      : data.lastAgo <= 0
        ? t("aujourd'hui", 'today')
        : data.lastAgo === 1
          ? t('hier', 'yesterday')
          : t(`il y a ${data.lastAgo} j`, `${data.lastAgo} d ago`)

  const tonnage = data.kpis.liftedKg >= 10000
    ? { value: formatFrenchNumber(Math.round(data.kpis.liftedKg / 100) / 10), unit: 't' }
    : { value: formatFrenchNumber(Math.round(data.kpis.liftedKg)), unit: 'kg' }

  return (
    <div className="space-y-3">
      {/* Hero card */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={springs.slowSpatial}
        className="relative overflow-hidden rounded-[40px] bg-primary-container p-6 text-on-primary-container"
      >
        <MaterialShape
          shape="sunny"
          fill="fill-primary/25"
          spin
          className="pointer-events-none absolute -top-16 -right-20 h-64 w-64"
        />
        <MaterialShape
          shape="cookie4"
          fill="fill-on-primary-container/10"
          rotate={-12}
          className="pointer-events-none absolute -bottom-10 left-32 h-28 w-28"
        />

        <div className="relative">
          <p className="text-label-large-emphasized uppercase tracking-[0.12em] opacity-80">
            {t('Cette semaine', 'This week')}
          </p>
          <div className="mt-1 flex items-end gap-3">
            <span className="text-[112px] leading-[0.85] font-[750] tracking-[-0.04em] tabular-nums">
              {data.weekCount}
            </span>
            <span className="pb-2 text-headline-small-emphasized leading-tight">
              {data.weekCount > 1 ? t('séances', 'workouts') : t('séance', 'workout')}
            </span>
          </div>

          {data.last ? (
            <button
              type="button"
              onClick={() => onSelectLoggedWorkout(data.last!)}
              aria-label={`${t('Voir la dernière séance', 'View last workout')} : ${data.last.title}`}
              className={
                // Stretched over the whole card (its padding included), so the
                // card opens the last workout; the action buttons sit above it.
                'mt-4 block max-w-full text-left outline-none ' +
                'after:absolute after:-inset-6 after:rounded-[40px] after:transition-colors after:duration-m3-short-4 ' +
                'hover:after:bg-on-primary-container/[0.06] active:after:bg-on-primary-container/10 ' +
                'focus-visible:after:outline-2 focus-visible:after:outline-offset-[-4px] focus-visible:after:outline-on-primary-container'
              }
            >
              <span className="block text-body-medium opacity-80">
                {t('Dernière séance', 'Last workout')} · {agoLabel}
              </span>
              <span className="block truncate text-title-large-emphasized">{data.last.title}</span>
            </button>
          ) : (
            <p className="mt-4 text-body-large opacity-90">
              {t('Prêt pour ta première séance ?', 'Ready for your first workout?')}
            </p>
          )}

          <div className="relative z-10 mt-5 flex items-center gap-2">
            {onStartWorkout && (
              <Button
                size="md"
                icon={Play}
                iconClassName="fill-current"
                onClick={onStartWorkout}
                className="flex-1 bg-on-primary-container text-primary-container"
              >
                {t('Démarrer', 'Start')}
              </Button>
            )}
            {data.last && onTrainAgain && (
              <IconButton
                icon={RotateCcw}
                size="xl"
                square
                variant="surface"
                className="bg-on-primary-container/15 text-on-primary-container"
                label={t('Refaire la dernière séance', 'Repeat last workout')}
                onClick={() => onTrainAgain(data.last!)}
              />
            )}
          </div>
        </div>
      </motion.section>

      {/* Shape-backed stats */}
      <div className="grid grid-cols-3 gap-3">
        <StatTile
          shape="cookie9"
          fill="fill-tertiary-container"
          iconClass="text-on-tertiary-container"
          icon={Dumbbell}
          value={tonnage.value}
          unit={tonnage.unit}
          label={t('Soulevés · 7 j', 'Lifted · 7 d')}
        />
        <StatTile
          shape="clover4"
          fill="fill-secondary-container"
          iconClass="text-on-secondary-container"
          icon={Clock3}
          value={formatDurationMinutes(data.kpis.durationMinutes)}
          label={t('Temps · 7 j', 'Time · 7 d')}
        />
        <StatTile
          shape="sunny"
          fill="fill-primary"
          iconClass="text-on-primary"
          icon={Flame}
          value={`${data.streak}`}
          label={isEn ? (data.streak > 1 ? 'Week streak' : 'Week streak') : data.streak > 1 ? 'Semaines de suite' : 'Semaine de suite'}
        />
      </div>
    </div>
  )
}

function StatTile({
  shape,
  fill,
  iconClass,
  icon: Icon,
  value,
  unit,
  label,
}: {
  shape: 'cookie9' | 'clover4' | 'sunny'
  fill: string
  iconClass: string
  icon: typeof Dumbbell
  value: string
  /** Shown smaller after the value. */
  unit?: string
  label: string
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-[28px] bg-surface-container p-4">
      <MaterialShape shape={shape} fill={fill} className="h-12 w-12">
        <Icon className={`h-5 w-5 ${iconClass}`} strokeWidth={2.2} />
      </MaterialShape>
      {/* Full width so the value shrinks to fit the tile (e.g. "9.400 kg" on a narrow phone). */}
      <div className="w-full min-w-0">
        <FitText className="text-title-large-emphasized tabular-nums text-on-surface">
          {value}
          {unit && <span className="ml-[0.12em] text-[0.64em] text-on-surface-variant">{unit}</span>}
        </FitText>
        <p className="line-clamp-2 text-label-medium text-on-surface-variant">{label}</p>
      </div>
    </div>
  )
}
