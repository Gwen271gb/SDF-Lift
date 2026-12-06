/**
 * Week-by-week calendar logic shared by both interfaces (classic/src imports this file
 * directly: no `@/` imports): weeks and days, and a friend's workouts loaded page by
 * page as their calendar goes back in time. Each interface draws it its own way.
 * (lib/weekCalendar holds the monthly calendar's week summaries.)
 */
import { useCallback, useEffect, useMemo, useState } from 'react'

export type WeekStart = 'monday' | 'sunday'

/** What the calendar needs from a workout: its local ISO date-time (day = 10 first characters). */
export interface CalendarItem {
  startedAt: string
}

export interface CalendarDay<T> {
  /** `YYYY-MM-DD` */
  key: string
  date: Date
  /** Workouts of the day, in the order given (newest first if the list is). */
  items: T[]
}

const DAY_MS = 86_400_000
/** A swipe longer (px) or faster (px/s) than this changes the week. */
const SWIPE_DISTANCE = 50
const SWIPE_SPEED = 400

/** Local `YYYY-MM-DD` of a date (toISOString would use UTC and shift the day at night). */
export function dayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Local midnight of the day written in an ISO date-time (its first 10 characters). */
export function dayOf(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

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

/** The seven days of the week `offset` with their workouts. */
export function buildWeek<T extends CalendarItem>(
  items: readonly T[],
  offset: number,
  now: Date,
  weekStartsOn: WeekStart,
): CalendarDay<T>[] {
  const byDay = new Map<string, T[]>()
  for (const item of items) {
    const key = item.startedAt.slice(0, 10)
    const list = byDay.get(key)
    if (list) list.push(item)
    else byDay.set(key, [item])
  }
  const start = weekStartAt(offset, now, weekStartsOn)
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(start)
    date.setDate(start.getDate() + i)
    const key = dayKey(date)
    return { key, date, items: byDay.get(key) ?? [] }
  })
}

/**
 * The selected day: `selectedKey` if it is in the week, else today if it has a
 * workout, the last day with one, today, or the first day.
 */
export function selectedDay<T>(days: CalendarDay<T>[], selectedKey: string | null, now: Date): CalendarDay<T> {
  const today = dayKey(now)
  return (
    days.find((d) => d.key === selectedKey) ??
    days.find((d) => d.key === today && d.items.length > 0) ??
    [...days].reverse().find((d) => d.items.length > 0) ??
    days.find((d) => d.key === today) ??
    days[0]
  )
}

/** "Cette semaine", "Semaine dernière", or the dates ("23–29 nov.", with the year if not this one). */
export function weekLabel(
  days: CalendarDay<unknown>[],
  offset: number,
  now: Date,
  locale: string,
  t: (fr: string, en: string) => string,
): string {
  if (offset === 0) return t('Cette semaine', 'This week')
  if (offset === -1) return t('Semaine dernière', 'Last week')
  const first = days[0].date
  const last = days[days.length - 1].date
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: last.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  }).formatRange(first, last)
}

/** Week change asked by a horizontal swipe: -1 previous (to the right), 1 next, 0 none. */
export function swipeToWeek(offsetX: number, velocityX: number): -1 | 0 | 1 {
  if (offsetX > SWIPE_DISTANCE || velocityX > SWIPE_SPEED) return -1
  if (offsetX < -SWIPE_DISTANCE || velocityX < -SWIPE_SPEED) return 1
  return 0
}

// ---------------------------------------------------------------------------
// A friend's workouts for their calendar
// ---------------------------------------------------------------------------

/** Workouts asked at a time (the most the server gives). */
export const FRIEND_PAGE = 100

export interface FriendItem extends CalendarItem {
  id: string
  username: string
}

interface FriendState<T> {
  username: string
  /** Newest first. */
  items: T[]
  /** Date of the oldest workout received: the next page starts there. */
  cursor: string | null
  hasMore: boolean
}

export interface UseFriendCalendarOptions<T> {
  /** One page of a friend's workouts older than `before` (server `?user=`). */
  fetchPage: (limit: number, before: string | undefined, username: string) => Promise<T[]>
  referenceNow: Date
  weekStartsOn: WeekStart
}

/**
 * A friend's calendar: the week shown, the selected day, and their workouts loaded
 * page by page while going back in time. The week and the day survive opening a
 * workout's detail, so back returns to the same place.
 */
export function useFriendCalendar<T extends FriendItem>({
  fetchPage,
  referenceNow,
  weekStartsOn,
}: UseFriendCalendarOptions<T>) {
  const [data, setData] = useState<FriendState<T> | null>(null)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [weekOffset, setWeekOffset] = useState(0)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  /** Oldest day shown elsewhere (a month view), loaded like the week shown. */
  const [coverFrom, setCoverFrom] = useState(Number.POSITIVE_INFINITY)

  const loadPage = useCallback(
    async (username: string, before: string | null) => {
      setLoading(true)
      setFailed(false)
      try {
        const raw = await fetchPage(FRIEND_PAGE, before ?? undefined, username)
        setData((prev) => {
          if (!prev || prev.username !== username) return prev
          // An older server ignores `user` and mixes every friend: keep this one's.
          const known = new Set(prev.items.map((w) => w.id))
          const added = raw.filter((w) => w.username === username && !known.has(w.id))
          return {
            username,
            items: [...prev.items, ...added].sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
            cursor: raw.length > 0 ? raw[raw.length - 1].startedAt : prev.cursor,
            hasMore: raw.length >= FRIEND_PAGE,
          }
        })
      } catch {
        setFailed(true)
      } finally {
        setLoading(false)
      }
    },
    [fetchPage],
  )

  /**
   * Shows `username`'s calendar on the week of their last workout (visible right away),
   * with the workouts already known (`seed`) until the server answers.
   */
  const open = useCallback(
    (username: string, seed: T[], lastWorkoutAt: string | null) => {
      const offset = lastWorkoutAt ? weekOffsetOf(dayOf(lastWorkoutAt), referenceNow, weekStartsOn) : 0
      setWeekOffset(Number.isFinite(offset) ? Math.min(0, offset) : 0)
      setSelectedKey(null)
      setCoverFrom(Number.POSITIVE_INFINITY)
      setData({ username, items: seed.filter((w) => w.username === username), cursor: null, hasMore: true })
      void loadPage(username, null)
    },
    [loadPage, referenceNow, weekStartsOn],
  )

  /** Asks the newest workouts again (new ones are added). */
  const reload = useCallback(() => {
    if (data) void loadPage(data.username, null)
  }, [data, loadPage])

  const shownWeekStart = weekStartAt(weekOffset, referenceNow, weekStartsOn).getTime()

  // Going back in time: load older pages until the week (and month) shown is covered.
  useEffect(() => {
    if (!data?.hasMore || !data.cursor || loading || failed) return
    if (dayOf(data.cursor).getTime() > Math.min(shownWeekStart, coverFrom)) {
      void loadPage(data.username, data.cursor)
    }
  }, [data, loading, failed, shownWeekStart, coverFrom, loadPage])

  /** Oldest reachable week: the first workout's once everything is loaded. */
  const minWeekOffset = useMemo(() => {
    if (!data || data.hasMore) return Number.NEGATIVE_INFINITY
    const oldest = data.items[data.items.length - 1]
    return oldest ? Math.min(0, weekOffsetOf(dayOf(oldest.startedAt), referenceNow, weekStartsOn)) : 0
  }, [data, referenceNow, weekStartsOn])

  /** Older pages are still coming for the week starting at `weekStart`. */
  const weekPending = (weekStart: Date) =>
    loading && (!data?.cursor || dayOf(data.cursor).getTime() > weekStart.getTime())

  return {
    username: data?.username ?? null,
    items: data?.items ?? [],
    failed,
    loading,
    weekOffset,
    /** Shows another week (its default day selected). */
    setWeekOffset: (offset: number) => {
      setWeekOffset(Math.min(0, offset))
      setSelectedKey(null)
    },
    minWeekOffset,
    selectedKey,
    setSelectedKey,
    weekPending,
    /** Also loads the workouts from `date` on (a month view showing older days). */
    showFrom: useCallback((date: Date) => setCoverFrom(date.getTime()), []),
    open,
    reload,
  }
}
