// Shared by both themes (classic imports it relatively): no `@/` imports here.
// Logic of the themed date / time picker (each theme draws its own sheet).
import { useLayoutEffect, useRef } from 'react'

export interface DayCell {
  /** `YYYY-MM-DD` */
  iso: string
  day: number
  inMonth: boolean
  /** After `maxIso`: cannot be picked. */
  disabled: boolean
  today: boolean
}

export const pad2 = (n: number) => String(n).padStart(2, '0')

export function dayIso(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

/** Local date of a `YYYY-MM-DD` string (noon, safe from DST shifts). */
export function parseDayIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1, 12)
}

/** Whole weeks covering a month (`month` 0-based). */
export function monthGrid(
  year: number,
  month: number,
  weekStartsOn: 'monday' | 'sunday',
  todayIso: string,
  maxIso?: string,
): DayCell[] {
  const first = new Date(year, month, 1, 12)
  const startOffset = (first.getDay() - (weekStartsOn === 'monday' ? 1 : 0) + 7) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const total = Math.ceil((startOffset + daysInMonth) / 7) * 7
  const cells: DayCell[] = []
  for (let i = 0; i < total; i += 1) {
    const date = new Date(year, month, 1 - startOffset + i, 12)
    const iso = dayIso(date)
    cells.push({
      iso,
      day: date.getDate(),
      inMonth: date.getMonth() === month,
      disabled: maxIso ? iso > maxIso : false,
      today: iso === todayIso,
    })
  }
  return cells
}

/** Short weekday names in display order, e.g. ["L", "M", "M", …]. */
export function weekdayInitials(locale: string, weekStartsOn: 'monday' | 'sunday'): string[] {
  const fmt = new Intl.DateTimeFormat(locale, { weekday: 'narrow' })
  // 2026-11-30 is a Monday, 2026-11-29 a Sunday.
  const start = weekStartsOn === 'monday' ? 30 : 29
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2026, 10, start + i, 12)))
}

export function monthTitle(year: number, month: number, locale: string): string {
  const s = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(year, month, 1, 12))
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** "Aujourd’hui", "Hier" or "lun. 7 déc." */
export function formatPickerDay(iso: string, todayIso: string, lang: 'fr' | 'en', locale: string): string {
  if (iso === todayIso) return lang === 'en' ? 'Today' : 'Aujourd’hui'
  const yesterday = parseDayIso(todayIso)
  yesterday.setDate(yesterday.getDate() - 1)
  if (iso === dayIso(yesterday)) return lang === 'en' ? 'Yesterday' : 'Hier'
  const date = parseDayIso(iso)
  const sameYear = date.getFullYear() === parseDayIso(todayIso).getFullYear()
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(date)
}

/** Full date for screen readers, e.g. "lundi 7 décembre 2026". */
export function formatDayLong(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(
    parseDayIso(iso),
  )
}

/**
 * Scroll-snap wheel column (hours or minutes): the centred row is the value.
 * Items must be `itemHeight` tall, with `itemHeight * 2` of padding above and below.
 */
export function useWheelColumn(count: number, value: number, onChange: (index: number) => void, itemHeight: number) {
  const ref = useRef<HTMLDivElement | null>(null)
  // Start on the current value; later changes come from the user scrolling.
  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = value * itemHeight
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const onScroll = () => {
    const el = ref.current
    if (!el) return
    const index = Math.min(count - 1, Math.max(0, Math.round(el.scrollTop / itemHeight)))
    if (index !== value) onChange(index)
  }
  const select = (index: number) => {
    onChange(index)
    ref.current?.scrollTo({ top: index * itemHeight, behavior: 'smooth' })
  }
  return { ref, onScroll, select }
}
