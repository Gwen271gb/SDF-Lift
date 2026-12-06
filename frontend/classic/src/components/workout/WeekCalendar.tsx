import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { animate, motion, useAnimate, useMotionValue, type PanInfo } from 'motion/react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { IconButton } from '@/components/ui/IconButton'
import { getWorkoutColorHex } from '@/data/workoutColors'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { WorkoutColorToken } from '@/types/workout'
import {
  buildWeek,
  dayKey,
  selectedDay,
  swipeToWeek,
  weekLabel,
  type CalendarDay,
  type WeekStart,
} from '../../../../src/lib/weekNavigation'

/** What the calendar needs from a workout (yours or a friend's). */
export interface WeekCalendarItem {
  /** Local ISO date-time: its first 10 characters are the day. */
  startedAt: string
  colorId: WorkoutColorToken
}

const WEEKDAYS_FR = ['LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM', 'DIM']
const WEEKDAYS_EN = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']
/** Colored dots under a day with several workouts. */
const MAX_DOTS = 3
/** Most the days follow the finger during a swipe (px), less than the clip margin below. */
const MAX_PULL = 12

export interface WeekCalendarProps<T extends WeekCalendarItem> {
  items: readonly T[]
  referenceNow: Date
  weekStartsOn: WeekStart
  /** Week shown: 0 this week, -1 last week... */
  weekOffset?: number
  /** Makes the calendar navigable (swipe, arrows); called with the week to show. */
  onWeekOffsetChange?: (offset: number) => void
  /** Oldest week that can be reached when navigable (default: no limit). */
  minWeekOffset?: number
  /** Selected day (`YYYY-MM-DD`); null or outside the week = the default day. */
  selectedKey: string | null
  onSelectedKeyChange: (key: string) => void
  /** Shown under the days, for the selected day (and the whole week). */
  children?: (day: CalendarDay<T>, week: CalendarDay<T>[]) => ReactNode
}

/**
 * Home-style week calendar of the classic interface: seven days with a colored dot
 * per workout. Navigable, it also goes to previous weeks (swipe or arrows), never past
 * this week. Same logic as the Material one (src/lib/weekNavigation).
 */
export function WeekCalendar<T extends WeekCalendarItem>({
  items,
  referenceNow,
  weekStartsOn,
  weekOffset = 0,
  onWeekOffsetChange,
  minWeekOffset = Number.NEGATIVE_INFINITY,
  selectedKey,
  onSelectedKeyChange,
  children,
}: WeekCalendarProps<T>) {
  const { t, isEn, locale } = useI18n()
  const navigable = Boolean(onWeekOffsetChange)
  /** The days row: one element that always stays (a week change only nudges it). */
  const [gridRef, animateGrid] = useAnimate<HTMLDivElement>()
  const shownOffset = useRef(weekOffset)
  /** A drag happened since the finger went down: its click must not select a day. */
  const dragged = useRef(false)
  /** How far the days follow the finger (a little, and always back to 0). */
  const pullX = useMotionValue(0)

  const days = useMemo(
    () => buildWeek(items, weekOffset, referenceNow, weekStartsOn),
    [items, weekOffset, referenceNow, weekStartsOn],
  )
  const selected = selectedDay(days, selectedKey, referenceNow)
  const todayKey = dayKey(referenceNow)
  const labels = isEn ? WEEKDAYS_EN : WEEKDAYS_FR

  const canPrev = navigable && weekOffset - 1 >= minWeekOffset
  const canNext = navigable && weekOffset < 0
  const go = (delta: -1 | 1) => {
    if (delta === -1 ? !canPrev : !canNext) return
    onWeekOffsetChange?.(weekOffset + delta)
  }

  const dayLabel = (day: CalendarDay<T>) => {
    const date = day.date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })
    const n = day.items.length
    if (n === 0) return date
    return `${date}, ${n} ${n > 1 ? t('séances', 'workouts') : t('séance', 'workout')}`
  }

  // A new week slides in a little from where it comes from. Always ends fully shown,
  // even if interrupted: no second copy of the days that could stay invisible.
  useEffect(() => {
    const from = shownOffset.current
    shownOffset.current = weekOffset
    if (!navigable || from === weekOffset || !gridRef.current) return
    const dir = weekOffset > from ? 1 : -1
    void animateGrid(gridRef.current, { x: [dir * 32, 0], opacity: [0.2, 1] }, { duration: 0.22, ease: 'easeOut' })
  }, [weekOffset, navigable, animateGrid, gridRef])

  const grid = (
    <div ref={gridRef} className="grid grid-cols-7 gap-0.5">
      {days.map((day) => {
        const isSelected = day.key === selected.key
        return (
          <button
            key={day.key}
            type="button"
            aria-label={dayLabel(day)}
            aria-pressed={isSelected}
            onClick={() => {
              if (!dragged.current) onSelectedKeyChange(day.key)
            }}
            className="flex flex-col items-center gap-1 rounded-2xl py-0.5 transition-colors"
          >
            <span className="text-[10px] font-medium tracking-wider text-zinc-500">
              {labels[(day.date.getDay() + 6) % 7]}
            </span>
            <span
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-semibold tabular-nums transition-colors',
                isSelected
                  ? 'bg-white text-black'
                  : day.key === todayKey
                    ? 'bg-white/12 text-white'
                    : 'text-zinc-300',
              )}
            >
              {day.date.getDate()}
            </span>
            <span className="flex h-1.5 gap-0.5">
              {day.items.length === 0 ? (
                <span className="h-1.5 w-1.5" />
              ) : (
                day.items.slice(0, MAX_DOTS).map((item, i) => (
                  <span
                    key={i}
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: getWorkoutColorHex(item.colorId) }}
                  />
                ))
              )}
            </span>
          </button>
        )
      })}
    </div>
  )

  return (
    <div className="space-y-3">
      {navigable && (
        <div className="flex items-center justify-between gap-2">
          <p aria-live="polite" className="truncate text-[14px] font-semibold text-white">
            {weekLabel(days, weekOffset, referenceNow, locale, t)}
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            <IconButton
              icon={ChevronLeft}
              variant="tonal"
              size="sm"
              label={t('Semaine précédente', 'Previous week')}
              disabled={!canPrev}
              onClick={() => go(-1)}
            />
            <IconButton
              icon={ChevronRight}
              variant="tonal"
              size="sm"
              label={t('Semaine suivante', 'Next week')}
              disabled={!canNext}
              onClick={() => go(1)}
            />
          </div>
        </div>
      )}

      {navigable ? (
        // Swipe right for the previous week, left for the next one. The days only follow
        // the finger a little (never out of the card) and come back; vertical scrolling
        // stays with the page. A pan, not a drag: nothing is left shifted after it.
        <motion.div
          onPointerDownCapture={() => {
            dragged.current = false
          }}
          onPanStart={() => {
            dragged.current = true
          }}
          onPan={(_: unknown, info: PanInfo) => {
            pullX.set(Math.max(-MAX_PULL, Math.min(MAX_PULL, info.offset.x * 0.3)))
          }}
          onPanEnd={(_: unknown, info: PanInfo) => {
            void animate(pullX, 0, { type: 'spring', stiffness: 500, damping: 40 })
            const delta = swipeToWeek(info.offset.x, info.velocity.x)
            if (delta !== 0) go(delta)
          }}
          style={{ touchAction: 'pan-y' }}
          className="relative -mx-3 overflow-x-clip px-3"
        >
          <motion.div style={{ x: pullX }}>
            {grid}
          </motion.div>
        </motion.div>
      ) : (
        grid
      )}

      {children?.(selected, days)}
    </div>
  )
}
