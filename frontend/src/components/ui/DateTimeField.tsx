import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { Sheet, SheetActions, SheetHeader } from '@/components/ui/Sheet'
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
} from '@/lib/dateTimePicker'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'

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

const ITEM_H = 44

/**
 * Material 3 date + time field: a tonal pill showing the day and time; tapping
 * it opens a sheet with a month calendar and hour / minute wheels.
 */
export function DateTimeField({ label, date, time, onChange, invalid = false }: Props) {
  const { t, lang, locale } = useI18n()
  const [open, setOpen] = useState(false)
  const todayIso = dayIso(new Date())

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${label} : ${formatDayLong(date, locale)}, ${time}`}
        className={cn(
          'state-layer flex w-full items-center justify-between gap-3 rounded-[20px] bg-surface-container-highest px-4 py-3 text-left',
          invalid && 'ring-2 ring-error',
        )}
      >
        <span className="text-label-large text-on-surface-variant">{label}</span>
        <span className="flex items-baseline gap-2 text-on-surface">
          <span className="text-body-large">{formatPickerDay(date, todayIso, lang, locale)}</span>
          <span className="text-title-large-emphasized tabular-nums">{time}</span>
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
            okLabel={t('OK', 'OK')}
            cancelLabel={t('Annuler', 'Cancel')}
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
  okLabel,
  cancelLabel,
}: {
  label: string
  date: string
  time: string
  todayIso: string
  onCancel: () => void
  onConfirm: (date: string, time: string) => void
  okLabel: string
  cancelLabel: string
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
    <>
      <SheetHeader title={label} description={t('Choisis le jour et l’heure', 'Pick the day and time')} />

      <div className="flex items-center justify-between pb-2">
        <IconButton icon={ChevronLeft} label={t('Mois précédent', 'Previous month')} onClick={() => shift(-1)} />
        <span className="text-title-medium-emphasized text-on-surface">{monthTitle(view.year, view.month, locale)}</span>
        <IconButton
          icon={ChevronRight}
          label={t('Mois suivant', 'Next month')}
          disabled={nextDisabled}
          onClick={() => shift(1)}
        />
      </div>
      <div className="grid grid-cols-7 text-center text-label-medium text-on-surface-variant">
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
                'mx-auto flex h-10 w-10 items-center justify-center rounded-full text-body-large tabular-nums transition-colors',
                selected
                  ? 'bg-primary text-on-primary'
                  : c.today
                    ? 'text-primary ring-1 ring-primary'
                    : c.inMonth
                      ? 'text-on-surface'
                      : 'text-outline',
                c.disabled && 'opacity-30',
              )}
            >
              {c.day}
            </button>
          )
        })}
      </div>

      <div className="relative mt-4 flex items-center justify-center gap-2 rounded-[24px] bg-surface-container-high py-1">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 top-1/2 h-11 -translate-y-1/2 rounded-full bg-primary-container"
        />
        <Wheel count={24} value={hour} onChange={setHour} label={t('Heures', 'Hours')} />
        <span className="relative text-headline-small-emphasized text-on-primary-container">:</span>
        <Wheel count={60} value={minute} onChange={setMinute} label="Minutes" />
      </div>

      <SheetActions className="pb-4">
        <Button variant="tonal" size="md" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button size="md" onClick={() => onConfirm(day, `${pad2(hour)}:${pad2(minute)}`)}>
          {okLabel}
        </Button>
      </SheetActions>
    </>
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
      className="relative w-20 cursor-grab touch-none overflow-hidden outline-none select-none focus-visible:ring-2 focus-visible:ring-primary active:cursor-grabbing rounded-2xl"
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
              selected
                ? 'text-headline-small-emphasized text-on-primary-container'
                : 'text-title-large text-on-surface-variant',
            )}
            style={{
              height: ITEM_H,
              transform: `translateY(${row.y - ITEM_H / 2}px) scale(${1 - Math.min(row.distance, 2.5) * 0.08})`,
              opacity: Math.max(0, 1 - row.distance * 0.3),
            }}
          >
            {pad2(row.index)}
          </div>
        )
      })}
    </div>
  )
}
