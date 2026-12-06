import { useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, type PanInfo } from 'motion/react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { IconButton } from '@/components/ui/IconButton'
import { MaterialShape } from '@/components/ui/MaterialShape'
import { getWorkoutColorHex } from '@/data/workoutColors'
import { toLocalIso } from '@/lib/clock'
import { getLocaleForLanguage, useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { springs } from '@/theme'
import type { WorkoutColorToken } from '@/types/workout'

/** What the calendar needs from a workout (yours or a friend's). */
export interface WeekCalendarItem {
  /** Local ISO date-time: its first 10 characters are the day. */
  startedAt: string
  colorId: WorkoutColorToken
}

export type WeekStart = 'monday' | 'sunday'

export interface WeekCalendarDay<T> {
  key: string
  date: Date
  /** Workouts of the day, as given (newest first if the list is). */
  items: T[]
}

const WEEKDAYS_FR = ['LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM', 'DIM']
const WEEKDAYS_EN = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']
const DAY_MS = 86_400_000
/** A swipe longer (px) or faster (px/s) than this changes the week. */
const SWIPE_DISTANCE = 50
const SWIPE_SPEED = 400
/** Colored marks under a day with several workouts. */
const MAX_DOTS = 3

/** Midnight of the first day of the week of `date`. */
export function startOfWeek(date: Date, weekStartsOn: WeekStart): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  const dow = weekStartsOn === 'sunday' ? d.getDay() : (d.getDay() + 6) % 7
  d.setDate(d.getDate() - dow)
  return d
}

/** Weeks from the week of `now` to the week of `date` (0 this week, -1 last week...). */
export function weekOffsetOf(date: Date, now: Date, weekStartsOn: WeekStart): number {
  const diff = startOfWeek(date, weekStartsOn).getTime() - startOfWeek(now, weekStartsOn).getTime()
  // Rounded: a daylight saving change makes a week 1 hour shorter or longer.
  return Math.round(diff / (7 * DAY_MS))
}

/** First day of the week `offset` weeks away from the week of `now`. */
export function weekStartAt(offset: number, now: Date, weekStartsOn: WeekStart): Date {
  const d = startOfWeek(now, weekStartsOn)
  d.setDate(d.getDate() + offset * 7)
  return d
}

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
  children?: (day: WeekCalendarDay<T>, week: WeekCalendarDay<T>[]) => ReactNode
}

/**
 * Home-style week calendar: seven days with the workout colors under them; a day is
 * selected with a shape. Navigable, it also goes to previous weeks (swipe or arrows),
 * never past this week.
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
  const { t, lang, isEn } = useI18n()
  const locale = getLocaleForLanguage(lang)
  const navigable = Boolean(onWeekOffsetChange)
  /** -1 previous week, 1 next week: where the new week slides in from. */
  const [direction, setDirection] = useState(0)
  /** A drag happened since the finger went down: its click must not select a day. */
  const dragged = useRef(false)

  const days = useMemo(() => {
    const byDay = new Map<string, T[]>()
    for (const item of items) {
      const key = item.startedAt.slice(0, 10)
      const list = byDay.get(key)
      if (list) list.push(item)
      else byDay.set(key, [item])
    }
    const start = weekStartAt(weekOffset, referenceNow, weekStartsOn)
    return Array.from({ length: 7 }, (_, i): WeekCalendarDay<T> => {
      const date = new Date(start)
      date.setDate(start.getDate() + i)
      const key = toLocalIso(date).slice(0, 10)
      return { key, date, items: byDay.get(key) ?? [] }
    })
  }, [items, referenceNow, weekStartsOn, weekOffset])

  const todayKey = toLocalIso(referenceNow).slice(0, 10)
  const selected =
    days.find((d) => d.key === selectedKey) ??
    days.find((d) => d.key === todayKey && d.items.length > 0) ??
    [...days].reverse().find((d) => d.items.length > 0) ??
    days.find((d) => d.key === todayKey) ??
    days[0]

  const labels = isEn ? WEEKDAYS_EN : WEEKDAYS_FR
  const weekdayLabel = (date: Date) => labels[(date.getDay() + 6) % 7]

  const canPrev = navigable && weekOffset - 1 >= minWeekOffset
  const canNext = navigable && weekOffset < 0
  const go = (delta: -1 | 1) => {
    if (delta === -1 ? !canPrev : !canNext) return
    setDirection(delta)
    onWeekOffsetChange?.(weekOffset + delta)
  }

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > SWIPE_DISTANCE || info.velocity.x > SWIPE_SPEED) go(-1)
    else if (info.offset.x < -SWIPE_DISTANCE || info.velocity.x < -SWIPE_SPEED) go(1)
  }

  const weekLabel = (() => {
    if (weekOffset === 0) return t('Cette semaine', 'This week')
    if (weekOffset === -1) return t('Semaine dernière', 'Last week')
    const first = days[0].date
    const last = days[6].date
    const sameYear = last.getFullYear() === referenceNow.getFullYear()
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: sameYear ? undefined : 'numeric',
    }).formatRange(first, last)
  })()

  const dayLabel = (day: WeekCalendarDay<T>) => {
    const date = day.date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })
    const n = day.items.length
    if (n === 0) return date
    return `${date}, ${n} ${n > 1 ? t('séances', 'workouts') : t('séance', 'workout')}`
  }

  const grid = (
    <motion.div
      key={weekOffset}
      custom={direction}
      variants={{
        enter: (dir: number) => ({ x: dir * 48, opacity: 0 }),
        center: { x: 0, opacity: 1 },
        exit: (dir: number) => ({ x: dir * -48, opacity: 0 }),
      }}
      initial={navigable ? 'enter' : false}
      animate="center"
      exit="exit"
      transition={springs.fastSpatial}
      className="grid grid-cols-7 gap-0.5"
    >
      {days.map((day) => {
        const isSelected = day.key === selected.key
        const isToday = day.key === todayKey
        return (
          <button
            key={day.key}
            type="button"
            aria-label={dayLabel(day)}
            aria-pressed={isSelected}
            onClick={() => {
              if (!dragged.current) onSelectedKeyChange(day.key)
            }}
            className="flex flex-col items-center gap-1.5 rounded-2xl py-0.5"
          >
            <span className="text-label-medium text-on-surface-variant">{weekdayLabel(day.date)}</span>
            <MaterialShape
              shape={isSelected ? 'cookie9' : 'circle'}
              rotate={isSelected ? 40 : 0}
              fill={
                isSelected ? 'fill-primary' : isToday ? 'fill-surface-container-highest' : 'fill-transparent'
              }
              className={cn(
                'h-10 w-10 text-title-medium-emphasized tabular-nums',
                isSelected ? 'text-on-primary' : 'text-on-surface',
              )}
            >
              {day.date.getDate()}
            </MaterialShape>
            {day.items.length > 1 ? (
              <span className="flex h-1.5 gap-0.5">
                {day.items.slice(0, MAX_DOTS).map((item, i) => (
                  <span
                    key={i}
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: getWorkoutColorHex(item.colorId) }}
                  />
                ))}
              </span>
            ) : (
              <span
                className="h-1.5 w-4 rounded-full"
                style={{
                  backgroundColor: day.items[0] ? getWorkoutColorHex(day.items[0].colorId) : 'transparent',
                }}
              />
            )}
          </button>
        )
      })}
    </motion.div>
  )

  return (
    <div className="space-y-3">
      {navigable && (
        <div className="flex items-center justify-between gap-2 pl-1">
          <p aria-live="polite" className="truncate text-title-medium-emphasized text-on-surface">
            {weekLabel}
          </p>
          <div className="flex shrink-0 items-center gap-1">
            <IconButton
              icon={ChevronLeft}
              variant="tonal"
              size="md"
              label={t('Semaine précédente', 'Previous week')}
              disabled={!canPrev}
              onClick={() => go(-1)}
            />
            <IconButton
              icon={ChevronRight}
              variant="tonal"
              size="md"
              label={t('Semaine suivante', 'Next week')}
              disabled={!canNext}
              onClick={() => go(1)}
            />
          </div>
        </div>
      )}

      {navigable ? (
        // Swipe right for the previous week, left for the next one; the days follow the
        // finger a little and spring back. Vertical scrolling stays with the page.
        <motion.div
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.25}
          dragMomentum={false}
          onPointerDownCapture={() => {
            dragged.current = false
          }}
          onDragStart={() => {
            dragged.current = true
          }}
          onDragEnd={onDragEnd}
          style={{ touchAction: 'pan-y' }}
          className="relative"
        >
          <AnimatePresence initial={false} mode="popLayout" custom={direction}>
            {grid}
          </AnimatePresence>
        </motion.div>
      ) : (
        grid
      )}

      {children?.(selected, days)}
    </div>
  )
}
