import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { Sheet, SheetHeader } from '@/components/ui/Sheet'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import {
  dayIso,
  formatDayLong,
  formatPickerDay,
  monthGrid,
  monthTitle,
  pad2,
  parseDayIso,
  useWheelPicker,
  weekdayInitials,
} from '../../../../src/lib/dateTimePicker'

interface Props {
  /** "Début", "Fin"… also the sheet title. */
  label: string
  /** `YYYY-MM-DD` */
  date: string
  /** `HH:MM` */
  time: string
  onChange: (date: string, time: string) => void
  invalid?: boolean
}

const ITEM_H = 40

/**
 * Bento date + time field: a dark row showing the day and time; tapping it
 * opens a sheet with a month calendar and hour / minute wheels.
 */
export function DateTimeField({ label, date, time, onChange, invalid = false }: Props) {
  const { lang, locale } = useI18n()
  const [open, setOpen] = useState(false)
  const todayIso = dayIso(new Date())

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${label} : ${formatDayLong(date, locale)}, ${time}`}
        className={cn(
          'flex w-full items-center justify-between gap-3 rounded-xl border bg-black/45 px-3.5 py-2.5 text-left active:scale-[0.99]',
          invalid ? 'border-rose-500/60' : 'border-white/[0.08]',
        )}
      >
        <span className="text-[12px] text-zinc-400">{label}</span>
        <span className="flex items-baseline gap-2 text-white">
          <span className="text-[13px] text-zinc-300">{formatPickerDay(date, todayIso, lang, locale)}</span>
          <span className="text-[17px] font-bold tabular-nums">{time}</span>
        </span>
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        {open && (
          <PickerBody
            label={label}
            date={date}
            time={time}
            todayIso={todayIso}
            onCancel={() => setOpen(false)}
            onConfirm={(d, tm) => {
              onChange(d, tm)
              setOpen(false)
            }}
          />
        )}
      </Sheet>
    </>
  )
}

function PickerBody({
  label,
  date,
  time,
  todayIso,
  onCancel,
  onConfirm,
}: {
  label: string
  date: string
  time: string
  todayIso: string
  onCancel: () => void
  onConfirm: (date: string, time: string) => void
}) {
  const { t, locale } = useI18n()
  const { settings } = useAppData()
  const [day, setDay] = useState(date)
  const [hour, setHour] = useState(Number(time.slice(0, 2)) || 0)
  const [minute, setMinute] = useState(Number(time.slice(3, 5)) || 0)
  const initial = parseDayIso(date)
  const [view, setView] = useState({ year: initial.getFullYear(), month: initial.getMonth() })
  const cells = monthGrid(view.year, view.month, settings.weekStartsOn, todayIso, todayIso)
  const shift = (delta: number) =>
    setView((v) => {
      const d = new Date(v.year, v.month + delta, 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })
  const nextDisabled = `${view.year}-${pad2(view.month + 1)}` >= todayIso.slice(0, 7)

  return (
    <div className="px-4 pb-safe">
      <SheetHeader title={label} description={t('Choisis le jour et l’heure', 'Pick the day and time')} />

      <div className="flex items-center justify-between pb-1">
        <IconButton
          icon={ChevronLeft}
          size="md"
          variant="subtle"
          label={t('Mois précédent', 'Previous month')}
          onClick={() => shift(-1)}
        />
        <span className="text-[15px] font-semibold text-white">{monthTitle(view.year, view.month, locale)}</span>
        <IconButton
          icon={ChevronRight}
          size="md"
          variant="subtle"
          label={t('Mois suivant', 'Next month')}
          disabled={nextDisabled}
          className={cn(nextDisabled && 'opacity-30')}
          onClick={() => shift(1)}
        />
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] text-zinc-500">
        {weekdayInitials(locale, settings.weekStartsOn).map((w, i) => (
          <span key={i} className="py-1">
            {w}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {cells.map((c) => {
          const selected = c.iso === day
          return (
            <button
              key={c.iso}
              type="button"
              disabled={c.disabled}
              aria-pressed={selected}
              aria-label={formatDayLong(c.iso, locale)}
              onClick={() => setDay(c.iso)}
              className={cn(
                'mx-auto flex h-9 w-9 items-center justify-center rounded-full text-[14px] tabular-nums',
                selected
                  ? 'bg-white font-bold text-black'
                  : c.today
                    ? 'border border-white/40 text-white'
                    : c.inMonth
                      ? 'text-zinc-200'
                      : 'text-zinc-600',
                c.disabled && 'opacity-30',
              )}
            >
              {c.day}
            </button>
          )
        })}
      </div>

      <div className="relative mt-4 flex items-center justify-center gap-2 rounded-2xl border border-white/[0.06] bg-[#141416] py-1">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 top-1/2 h-10 -translate-y-1/2 rounded-xl bg-white/[0.08]"
        />
        <Wheel count={24} value={hour} onChange={setHour} label={t('Heures', 'Hours')} />
        <span className="relative text-[22px] font-bold text-white">:</span>
        <Wheel count={60} value={minute} onChange={setMinute} label="Minutes" />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 pb-4">
        <Button variant="outline" size="lg" onClick={onCancel}>
          {t('Annuler', 'Cancel')}
        </Button>
        <Button size="lg" onClick={() => onConfirm(day, `${pad2(hour)}:${pad2(minute)}`)}>
          OK
        </Button>
      </div>
    </div>
  )
}

function Wheel({
  count,
  value,
  onChange,
  label,
}: {
  count: number
  value: number
  onChange: (v: number) => void
  label: string
}) {
  const { rows, rootProps } = useWheelPicker({ count, value, onChange, itemHeight: ITEM_H })
  return (
    <div
      {...rootProps}
      role="listbox"
      aria-label={label}
      data-vaul-no-drag=""
      className="relative w-20 cursor-grab touch-none overflow-hidden rounded-xl outline-none select-none focus-visible:ring-2 focus-visible:ring-white/40 active:cursor-grabbing"
    >
      {rows.map((row) => {
        const selected = row.distance < 0.5
        return (
          <div
            key={row.key}
            role="option"
            aria-selected={selected}
            aria-label={pad2(row.index)}
            data-wheel-key={row.key}
            className={cn(
              'absolute inset-x-0 top-1/2 flex items-center justify-center tabular-nums',
              selected ? 'text-[22px] font-bold text-white' : 'text-[17px] text-zinc-500',
            )}
            style={{
              height: ITEM_H,
              transform: `translateY(${row.y - ITEM_H / 2}px) scale(${1 - Math.min(row.distance, 2.5) * 0.08})`,
              opacity: Math.max(0, 1 - row.distance * 0.32),
            }}
          >
            {pad2(row.index)}
          </div>
        )
      })}
    </div>
  )
}
