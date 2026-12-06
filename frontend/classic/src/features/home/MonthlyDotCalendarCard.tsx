import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Minimize2,
  Sparkles,
  X,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { ProgressRing } from '@/components/bento/ProgressRing'
import { BentoBox } from '@/components/ui/BentoBox'
import { getWorkoutColorHex } from '@/data/workoutColors'
import {
  computeMonthlyDotCalendars,
  filterLogsByPeriod,
  type MonthlyDotCalendarData,
  type MonthlyDotCell,
} from '@/lib/statsEngine'
import { useI18n } from '@/lib/i18n'
import { cn, formatFrenchNumber } from '@/lib/utils'
import {
  computePrWorkoutIds,
  computeWeekSummary,
  getWeekStart,
  monthlyTargetFromWeeklyGoal,
  shiftWeekKey,
  toDateKey,
  type WeekSummary,
} from '@/lib/weekCalendar'
import { useAppData } from '@/store/AppDataContext'
import type { LoggedWorkout } from '@/types/workout'
import { IconButton } from '@/components/ui/IconButton'
import { haptic } from '../../../../src/lib/haptics'

/** Mois calculés (navigation en vue agrandie) ; la vue compacte affiche les 3 derniers. */
const MONTHS_HISTORY = 12
const COMPACT_MONTHS = 3

interface MonthlyDotCalendarCardProps {
  /** Opens a workout of the week summary (not used when `onSelectWeek` is given). */
  onSelectWorkout?: (workout: LoggedWorkout) => void
  /** Makes the footer open the logbook. */
  onOpenLogbook?: () => void
  /** Someone else's workouts (a friend's); default: mine. */
  workouts?: LoggedWorkout[]
  /** Shows the monthly goal (from my weekly goal); off for someone else. */
  showGoal?: boolean
  /**
   * Week chosen elsewhere (`YYYY-MM-DD` of its first day): tapping a week calls
   * `onSelectWeek` instead of opening the week summary here.
   */
  selectedWeekKey?: string | null
  onSelectWeek?: (weekKey: string) => void
  /** First day of the oldest month on screen, when it changes (to load older workouts). */
  onShowMonth?: (monthStart: Date) => void
  /** `embedded`: no card around it (home top panel). */
  variant?: 'card' | 'embedded'
}

type LabeledMonth = MonthlyDotCalendarData & { label: string; year: number }

function chunkWeeks(cells: MonthlyDotCell[]): MonthlyDotCell[][] {
  const weeks: MonthlyDotCell[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

function lightHaptic() {
  haptic('select')
}

/**
 * Sélection d'une semaine par appui OU en glissant le doigt sur la grille
 * (la semaine sous le doigt se sélectionne en direct, d'un mois à l'autre).
 * Re-toucher la semaine déjà sélectionnée la désélectionne.
 *
 * Only the finger's movement picks the week: if choosing a week moves the grid
 * (content above changing height, page scroll), the point is shifted with it, so the
 * grid sliding under a still finger does not pick another week (and so on).
 */
function useWeekScrub(
  selectedWeekKey: string | null,
  onChange: (weekKey: string | null) => void,
) {
  const dragRef = useRef<{
    lastKey: string
    moved: boolean
    wasSelected: boolean
    /** The grid, and where it was when the finger went down. */
    grid: HTMLElement
    top: number
    left: number
  } | null>(null)

  const weekKeyAt = (x: number, y: number): string | null => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null
    return el?.closest<HTMLElement>('[data-week-key]')?.dataset.weekKey ?? null
  }

  return {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      const key = weekKeyAt(e.clientX, e.clientY)
      if (!key) return
      e.currentTarget.setPointerCapture(e.pointerId)
      const rect = e.currentTarget.getBoundingClientRect()
      dragRef.current = {
        lastKey: key,
        moved: false,
        wasSelected: key === selectedWeekKey,
        grid: e.currentTarget,
        top: rect.top,
        left: rect.left,
      }
      if (key !== selectedWeekKey) {
        onChange(key)
        lightHaptic()
      }
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current
      if (!drag) return
      const rect = drag.grid.getBoundingClientRect()
      const key = weekKeyAt(e.clientX + rect.left - drag.left, e.clientY + rect.top - drag.top)
      if (key && key !== drag.lastKey) {
        drag.lastKey = key
        drag.moved = true
        onChange(key)
        lightHaptic()
      }
    },
    onPointerUp: () => {
      const drag = dragRef.current
      dragRef.current = null
      if (drag && !drag.moved && drag.wasSelected) onChange(null)
    },
    onPointerCancel: () => {
      dragRef.current = null
    },
  }
}

export function MonthlyDotCalendarCard({
  onSelectWorkout,
  onOpenLogbook,
  workouts,
  showGoal = true,
  selectedWeekKey: chosenWeekKey,
  onSelectWeek,
  onShowMonth,
  variant = 'card',
}: MonthlyDotCalendarCardProps) {
  const { logs: myLogs, settings, referenceNow } = useAppData()
  const logs = workouts ?? myLogs
  const { t, locale, isEn } = useI18n()
  const [ownWeekKey, setOwnWeekKey] = useState<string | null>(null)
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null)
  /** Weeks chosen by the parent: no summary here, the parent shows the week. */
  const controlled = Boolean(onSelectWeek)
  const selectedWeekKey = controlled ? (chosenWeekKey ?? null) : ownWeekKey
  const setSelectedWeekKey = (key: string | null | ((k: string | null) => string | null)) => {
    const next = typeof key === 'function' ? key(selectedWeekKey) : key
    if (controlled) {
      if (next) onSelectWeek?.(next)
    } else setOwnWeekKey(next)
  }

  const months = useMemo<LabeledMonth[]>(
    () =>
      computeMonthlyDotCalendars(logs, MONTHS_HISTORY, referenceNow).map((m) => {
        const [y, mo] = m.monthKey.split('-').map(Number)
        const raw = new Date(y, mo - 1, 1).toLocaleDateString(locale, {
          month: 'long',
        })
        return { ...m, year: y, label: raw.charAt(0).toUpperCase() + raw.slice(1) }
      }),
    // weekStartsOn change l'alignement des grilles (registre global synchronisé)
    [logs, referenceNow, settings.weekStartsOn, locale],
  )
  const compactMonths = months.slice(-COMPACT_MONTHS)
  const currentMonth = months[months.length - 1]

  const currentWeekKey = toDateKey(getWeekStart(referenceNow, settings.weekStartsOn))
  const weekSummary = useMemo(
    () => (selectedWeekKey && !controlled ? computeWeekSummary(logs, selectedWeekKey) : null),
    [logs, selectedWeekKey, controlled],
  )
  const prWorkoutIds = useMemo(() => (controlled ? new Set<string>() : computePrWorkoutIds(logs)), [logs, controlled])

  const weekWorkoutsCount = useMemo(
    () => filterLogsByPeriod(logs, '7d', referenceNow).current.length,
    [logs, referenceNow],
  )
  const monthlyTarget = currentMonth
    ? monthlyTargetFromWeeklyGoal(
        settings.weeklyWorkoutGoal ?? 4,
        currentMonth.year,
        Number(currentMonth.monthKey.split('-')[1]) - 1,
      )
    : 16

  const scrub = useWeekScrub(selectedWeekKey, setSelectedWeekKey)
  const expandedMonth = expandedIndex !== null ? months[expandedIndex] : null

  // Oldest month on screen: the compact view's first, or the expanded one.
  const oldestShownKey = (expandedMonth ?? compactMonths[0])?.monthKey
  useEffect(() => {
    if (!oldestShownKey || !onShowMonth) return
    const [y, m] = oldestShownKey.split('-').map(Number)
    onShowMonth(new Date(y, m - 1, 1))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the month changes
  }, [oldestShownKey])

  const monthCount = currentMonth?.workoutsCount ?? 0
  const footerContent = (
    <>
      <div className="flex items-center gap-3">
        {showGoal && (
          <ProgressRing value={monthCount} max={monthlyTarget} label={monthCount} size={40} strokeWidth={2.5} />
        )}
        <div>
          <p className="text-[14px] font-semibold leading-snug text-white">
            {currentMonth?.label ?? t('Activité', 'Activity')}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500 tabular-nums">
            {showGoal
              ? `${monthCount} / ${monthlyTarget} ${t('ce mois', 'this month')}`
              : `${monthCount} ${monthCount > 1 ? t('séances', 'workouts') : t('séance', 'workout')} ${t('ce mois', 'this month')}`}{' '}
            · {weekWorkoutsCount} / {t('7j', '7d')}
          </p>
        </div>
      </div>
      {onOpenLogbook && <ChevronRight className="h-4 w-4 text-zinc-500" />}
    </>
  )

  // The gap around today's dot takes the color of what is behind the grid.
  const todayRingOffset =
    variant === 'embedded' ? 'ring-offset-[#101013]' : 'ring-offset-[#141416]'

  const content = (
    <>
      <AnimatePresence mode="wait" initial={false}>
        {expandedMonth ? (
          <motion.div
            key="expanded"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.18 }}
          >
            <ExpandedMonth
              month={expandedMonth}
              weekStartsOn={settings.weekStartsOn}
              locale={locale}
              selectedWeekKey={selectedWeekKey}
              canGoPrev={(expandedIndex ?? 0) > 0}
              canGoNext={(expandedIndex ?? 0) < months.length - 1}
              onPrev={() => setExpandedIndex((i) => (i === null ? i : Math.max(0, i - 1)))}
              onNext={() =>
                setExpandedIndex((i) => (i === null ? i : Math.min(months.length - 1, i + 1)))
              }
              onCollapse={() => setExpandedIndex(null)}
              scrub={scrub}
              t={t}
            />
          </motion.div>
        ) : (
          <motion.div
            key="compact"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            className="grid grid-cols-3 gap-2"
          >
            {compactMonths.map((month, idx) => (
              <div key={month.monthKey} className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedIndex(months.length - COMPACT_MONTHS + idx)
                  }
                  aria-label={t(`Agrandir ${month.label}`, `Expand ${month.label}`)}
                  className="rounded-full px-2 py-0.5 text-[11px] font-medium tracking-wide text-zinc-400 transition-colors active:bg-white/10 active:text-white"
                >
                  {month.label}
                </button>
                <div
                  {...scrub}
                  className="flex touch-none select-none flex-col"
                  aria-label={t(
                    'Calendrier : touche ou glisse sur une semaine',
                    'Calendar: tap or drag over a week',
                  )}
                >
                  {chunkWeeks(month.cells).map((week) => {
                    const weekKey = week[0].dateKey
                    const isSelected = weekKey === selectedWeekKey
                    return (
                      <div
                        key={weekKey}
                        data-week-key={weekKey}
                        className={cn(
                          'grid grid-cols-7 gap-x-[6px] rounded-full px-[5px] py-[3px] transition-colors duration-150',
                          isSelected && 'bg-white/[0.12]',
                        )}
                      >
                        {week.map((cell) => {
                          const isTrained = cell.inMonth && cell.level === 2
                          return (
                            <span
                              key={cell.dateKey}
                              className={cn(
                                'h-[6px] w-[6px] rounded-full',
                                !cell.inMonth && 'bg-white/[0.04]',
                                cell.inMonth && !isTrained && 'bg-white/[0.14]',
                                isTrained &&
                                  'bg-white shadow-[0_0_8px_rgba(255,255,255,0.65)]',
                                cell.isToday &&
                                  !isTrained &&
                                  cn('ring-1 ring-white/45 ring-offset-1', todayRingOffset),
                              )}
                            />
                          )
                        })}
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Résumé de la semaine sélectionnée : uniquement les séances */}
      <AnimatePresence initial={false}>
        {weekSummary && (
          <motion.div
            key="week-summary"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <WeekSummaryPanel
              summary={weekSummary}
              prWorkoutIds={prWorkoutIds}
              locale={locale}
              isEn={isEn}
              canGoNext={weekSummary.weekKey < currentWeekKey}
              onPrev={() => setSelectedWeekKey((k) => (k ? shiftWeekKey(k, -1) : k))}
              onNext={() => setSelectedWeekKey((k) => (k ? shiftWeekKey(k, 1) : k))}
              onClose={() => setSelectedWeekKey(null)}
              onSelectWorkout={(w) => onSelectWorkout?.(w)}
              t={t}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pied de carte : anneau = objectif mensuel dérivé de l'objectif hebdo */}
      {onOpenLogbook ? (
        <button
          type="button"
          onClick={onOpenLogbook}
          className="flex w-full items-center justify-between gap-3 border-t border-white/[0.06] pt-3 text-left transition-opacity active:opacity-80"
        >
          {footerContent}
        </button>
      ) : (
        <div className="flex w-full items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
          {footerContent}
        </div>
      )}
    </>
  )

  if (variant === 'embedded') {
    return <div className="space-y-4">{content}</div>
  }

  return (
    <BentoBox span={2} className="space-y-4 p-4">
      {content}
    </BentoBox>
  )
}

type TFn = (fr: string, en: string) => string
type ScrubHandlers = ReturnType<typeof useWeekScrub>

function ExpandedMonth({
  month,
  weekStartsOn,
  locale,
  selectedWeekKey,
  canGoPrev,
  canGoNext,
  onPrev,
  onNext,
  onCollapse,
  scrub,
  t,
}: {
  month: LabeledMonth
  weekStartsOn: 'monday' | 'sunday'
  locale: string
  selectedWeekKey: string | null
  canGoPrev: boolean
  canGoNext: boolean
  onPrev: () => void
  onNext: () => void
  onCollapse: () => void
  scrub: ScrubHandlers
  t: TFn
}) {
  // Initiales des jours, alignées sur le début de semaine (ex. L M M J V S D)
  const weekdayInitials = useMemo(() => {
    // 2024-01-01 est un lundi, 2023-12-31 un dimanche
    const first = weekStartsOn === 'sunday' ? new Date(2023, 11, 31) : new Date(2024, 0, 1)
    return Array.from({ length: 7 }, (_, i) =>
      new Date(first.getFullYear(), first.getMonth(), first.getDate() + i)
        .toLocaleDateString(locale, { weekday: 'narrow' })
        .toUpperCase(),
    )
  }, [weekStartsOn, locale])

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <IconButton
            variant="ghost"
            size="sm"
            icon={ChevronLeft}
            label={t('Mois précédent', 'Previous month')}
            onClick={onPrev}
            disabled={!canGoPrev}
          />
          <p className="min-w-[8.5rem] text-center text-[15px] font-semibold text-white">
            {month.label} {month.year}
          </p>
          <IconButton
            variant="ghost"
            size="sm"
            icon={ChevronRight}
            label={t('Mois suivant', 'Next month')}
            onClick={onNext}
            disabled={!canGoNext}
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-zinc-500 tabular-nums">
            {month.workoutsCount} {t('séances', 'workouts')}
          </span>
          <IconButton
            variant="surface"
            size="sm"
            icon={Minimize2}
            iconClassName="h-3.5 w-3.5"
            className="text-zinc-300"
            label={t('Réduire le calendrier', 'Collapse calendar')}
            onClick={onCollapse}
          />
        </div>
      </div>

      <div className="grid grid-cols-7 px-1.5 text-center text-[10px] font-medium text-zinc-600">
        {weekdayInitials.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>

      <div {...scrub} className="flex touch-none select-none flex-col gap-1">
        {chunkWeeks(month.cells).map((week) => {
          const weekKey = week[0].dateKey
          const isSelected = weekKey === selectedWeekKey
          return (
            <div
              key={weekKey}
              data-week-key={weekKey}
              className={cn(
                'grid grid-cols-7 rounded-2xl px-1.5 py-1 transition-colors duration-150',
                isSelected && 'bg-white/[0.1]',
              )}
            >
              {week.map((cell) => {
                const isTrained = cell.inMonth && cell.level === 2
                return (
                  <span
                    key={cell.dateKey}
                    className={cn(
                      'mx-auto flex h-8 w-8 items-center justify-center rounded-full text-[12px] tabular-nums',
                      !cell.inMonth && 'text-transparent',
                      cell.inMonth && !isTrained && 'text-zinc-500',
                      isTrained &&
                        'bg-white font-semibold text-black shadow-[0_0_10px_rgba(255,255,255,0.35)]',
                      cell.isToday && !isTrained && 'ring-1 ring-white/50 text-white',
                    )}
                  >
                    {cell.dayNumber}
                  </span>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function formatWeekRange(summary: WeekSummary, locale: string, isEn: boolean): string {
  const { start, end } = summary
  const sameMonth = start.getMonth() === end.getMonth()
  const endLabel = end.toLocaleDateString(locale, { day: 'numeric', month: 'short' })
  if (isEn) {
    const startLabel = start.toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
    })
    return sameMonth
      ? `Week of ${startLabel} – ${end.getDate()}`
      : `Week of ${startLabel} – ${endLabel}`
  }
  const startLabel = sameMonth
    ? String(start.getDate())
    : start.toLocaleDateString(locale, { day: 'numeric', month: 'short' })
  return `Semaine du ${startLabel} au ${endLabel}`
}

function formatVolume(kg: number): string {
  return kg >= 1000 ? `${formatFrenchNumber(kg / 1000)} t` : `${formatFrenchNumber(kg)} kg`
}

function WeekSummaryPanel({
  summary,
  prWorkoutIds,
  locale,
  isEn,
  canGoNext,
  onPrev,
  onNext,
  onClose,
  onSelectWorkout,
  t,
}: {
  summary: WeekSummary
  prWorkoutIds: Set<string>
  locale: string
  isEn: boolean
  canGoNext: boolean
  onPrev: () => void
  onNext: () => void
  onClose: () => void
  onSelectWorkout: (workout: LoggedWorkout) => void
  t: TFn
}) {
  const count = summary.workouts.length

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-black/40 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 pl-1">
          <p className="truncate text-[13px] font-semibold text-white">
            {formatWeekRange(summary, locale, isEn)}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500 tabular-nums">
            {count === 0
              ? t('Semaine de repos', 'Rest week')
              : `${count} ${count > 1 ? t('séances', 'workouts') : t('séance', 'workout')} · ${summary.sets} ${t('séries', 'sets')} · ${formatVolume(summary.liftedKg)}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center">
          <IconButton
            variant="ghost"
            size="sm"
            icon={ChevronLeft}
            label={t('Semaine précédente', 'Previous week')}
            onClick={onPrev}
          />
          <IconButton
            variant="ghost"
            size="sm"
            icon={ChevronRight}
            label={t('Semaine suivante', 'Next week')}
            onClick={onNext}
            disabled={!canGoNext}
          />
          <IconButton
            variant="ghost"
            size="sm"
            icon={X}
            iconClassName="h-3.5 w-3.5"
            className="text-zinc-500"
            label={t('Fermer le résumé', 'Close summary')}
            onClick={onClose}
          />
        </div>
      </div>

      {count > 0 && (
        <div className="mt-2 space-y-0.5">
          {summary.workouts.map((w) => {
            const date = new Date(w.startedAt)
            const weekday = date
              .toLocaleDateString(locale, { weekday: 'short' })
              .replace('.', '')
            const dayLabel = `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${date.getDate()}`
            const hasPr = prWorkoutIds.has(w.id)
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => onSelectWorkout(w)}
                className="flex w-full items-center gap-3 rounded-xl px-1 py-2 text-left transition-colors active:bg-white/[0.05]"
              >
                <span
                  className="h-7 w-1 shrink-0 rounded-full"
                  style={{ backgroundColor: getWorkoutColorHex(w.colorId) }}
                />
                <span className="w-12 shrink-0 text-[11px] text-zinc-500 tabular-nums">
                  {dayLabel}
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-white">
                  {w.title}
                </span>
                {hasPr && (
                  <span
                    className="flex shrink-0 items-center gap-0.5 text-[10px] font-semibold text-amber-300"
                    aria-label={t('Record battu', 'PR hit')}
                  >
                    <Sparkles className="h-3 w-3" />
                    PR
                  </span>
                )}
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-zinc-600" />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
