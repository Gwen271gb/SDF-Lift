// Shared by both themes (classic imports it relatively): no `@/` imports here.
// Logic of the themed date / time picker (each theme draws its own sheet).
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'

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

const mod = (n: number, m: number) => ((n % m) + m) % m

export interface WheelRow {
  /** Unwrapped position on the endless wheel (stable key while it is shown). */
  key: number
  /** Value shown (0 … count - 1). */
  index: number
  /** Offset from the centre line, px. */
  y: number
  /** Distance from the centre, in rows (0 = selected). */
  distance: number
}

/**
 * Endless wheel (hours, minutes) driven by pointer, mouse wheel and keyboard:
 * drag with momentum then snap, one row per wheel notch, loops 23 → 00, taps
 * on a row go to it, typing digits jumps to the value (e.g. "1" "7" → 17).
 * Calls `onChange` as soon as the centred value changes.
 */
export function useWheelPicker({
  count,
  value,
  onChange,
  itemHeight,
  visibleRows = 5,
}: {
  count: number
  value: number
  onChange: (index: number) => void
  itemHeight: number
  visibleRows?: number
}) {
  const [offset, setOffset] = useState(value)
  const offsetRef = useRef(value)
  const emittedRef = useRef(value)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const rootRef = useRef<HTMLDivElement | null>(null)
  const frameRef = useRef<number | null>(null)
  const settleTimer = useRef<number | undefined>(undefined)
  const typedRef = useRef({ text: '', at: 0 })
  const dragRef = useRef<{
    startY: number
    startOffset: number
    moved: boolean
    samples: Array<{ t: number; y: number }>
  } | null>(null)

  const apply = (next: number) => {
    offsetRef.current = next
    setOffset(next)
    const index = mod(Math.round(next), count)
    if (index !== emittedRef.current) {
      emittedRef.current = index
      onChangeRef.current(index)
    }
  }
  const stop = () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    frameRef.current = null
  }
  const animateTo = (target: number, duration: number) => {
    stop()
    const from = offsetRef.current
    if (from === target) return
    const t0 = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / duration)
      apply(from + (target - from) * (1 - (1 - p) ** 3))
      frameRef.current = p < 1 ? requestAnimationFrame(step) : null
    }
    frameRef.current = requestAnimationFrame(step)
  }
  /** Closest unwrapped position showing `index`. */
  const nearest = (index: number) => index + count * Math.round((offsetRef.current - index) / count)
  const snap = (duration = 160) => animateTo(Math.round(offsetRef.current), duration)

  // Mouse wheel / trackpad: needs a non-passive listener to keep the sheet still.
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    let notchTarget: number | null = null
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (e.deltaY === 0) return
      window.clearTimeout(settleTimer.current)
      // Mouse wheel notch (deltaY 50–120 depending on zoom / OS): exactly one row each.
      if (e.deltaMode !== 0 || Math.abs(e.deltaY) >= 40) {
        notchTarget = (notchTarget ?? Math.round(offsetRef.current)) + Math.sign(e.deltaY)
        animateTo(notchTarget, 140)
        settleTimer.current = window.setTimeout(() => {
          notchTarget = null
        }, 200)
        return
      }
      // Trackpad: small continuous deltas, then settle on the nearest row.
      stop()
      notchTarget = null
      apply(offsetRef.current + e.deltaY / 40)
      settleTimer.current = window.setTimeout(() => snap(), 120)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      el.removeEventListener('wheel', onWheel)
      window.clearTimeout(settleTimer.current)
      stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    // The bottom sheet would capture the pointer on the row under the finger;
    // rows are recycled while spinning, so the release would be lost.
    e.stopPropagation()
    stop()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = {
      startY: e.clientY,
      startOffset: offsetRef.current,
      moved: false,
      samples: [{ t: e.timeStamp, y: e.clientY }],
    }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    if (!d) return
    const dy = e.clientY - d.startY
    if (Math.abs(dy) > 4) d.moved = true
    if (!d.moved) return
    apply(d.startOffset - dy / itemHeight)
    d.samples.push({ t: e.timeStamp, y: e.clientY })
    if (d.samples.length > 6) d.samples.shift()
  }
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current
    dragRef.current = null
    if (!d) return
    if (!d.moved) {
      // Tap on a row: go to it.
      const row = (e.target as HTMLElement).closest<HTMLElement>('[data-wheel-key]')
      if (row) animateTo(Number(row.dataset.wheelKey), 220)
      return
    }
    // Fling: keep going with the release speed, then settle on a row.
    // Speed over the last 100 ms only: a finger held still before release does not fling.
    const recent = d.samples.filter((s) => e.timeStamp - s.t < 100)
    const first = recent[0]
    const dt = first ? Math.max(16, e.timeStamp - first.t) : 1
    const velocity = first ? -((e.clientY - first.y) / dt) / itemHeight : 0 // rows per ms
    const target = Math.round(offsetRef.current + velocity * 320)
    const distance = Math.abs(target - offsetRef.current)
    animateTo(target, Math.min(900, Math.max(180, distance * 70)))
  }
  const onPointerCancel = () => {
    if (!dragRef.current) return
    dragRef.current = null
    snap()
  }
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const base = Math.round(offsetRef.current)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      animateTo(base + (e.key === 'ArrowDown' ? 1 : -1), 150)
      return
    }
    if (/^\d$/.test(e.key)) {
      e.preventDefault()
      const now = e.timeStamp
      const typed = typedRef.current
      let text = now - typed.at < 1000 ? (typed.text + e.key).slice(-2) : e.key
      if (Number(text) >= count) text = e.key
      typedRef.current = { text, at: now }
      animateTo(nearest(Number(text)), 200)
    }
  }

  const half = Math.floor(visibleRows / 2) + 1
  const base = Math.round(offset)
  const rows: WheelRow[] = []
  for (let k = -half; k <= half; k += 1) {
    const key = base + k
    rows.push({ key, index: mod(key, count), y: (key - offset) * itemHeight, distance: Math.abs(key - offset) })
  }

  return {
    rows,
    rootProps: {
      ref: rootRef,
      tabIndex: 0,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onLostPointerCapture: onPointerCancel,
      onKeyDown,
      style: { height: itemHeight * visibleRows, touchAction: 'none' as const },
    },
  }
}
