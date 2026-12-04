/**
 * Local ISO timestamp WITHOUT timezone suffix (`YYYY-MM-DDTHH:MM:SS`),
 * the convention used by every `startedAt` in the app (date keys = slice(0, 10)).
 */
export function toLocalIso(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  )
}

/** Shifts a local ISO timestamp by whole days, keeping the time of day. */
export function shiftLocalIsoByDays(iso: string, days: number): string {
  const d = new Date(iso)
  d.setDate(d.getDate() + days)
  return toLocalIso(d)
}

/** Whole calendar days between two dates (local midnight to local midnight). */
export function calendarDaysBetween(from: Date, to: Date): number {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate())
  return Math.round((b.getTime() - a.getTime()) / 86_400_000)
}

/** `datetime-local` input value (`YYYY-MM-DDTHH:MM`). */
export function toDateTimeInputValue(iso: string): string {
  return iso.slice(0, 16)
}
