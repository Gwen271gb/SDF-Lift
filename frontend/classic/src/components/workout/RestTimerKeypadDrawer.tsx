import { useEffect, useState } from 'react'
import { Check, Delete, Settings, X } from 'lucide-react'
import { Drawer } from 'vaul'
import { useI18n } from '@/lib/i18n'
import {
  parseKeypadDigitsToSeconds,
  secondsToKeypadDisplay,
} from '@/lib/workoutTools'
import { IconButton } from '@/components/ui/IconButton'
import { Sheet } from '@/components/ui/Sheet'

interface RestTimerKeypadDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialSeconds: number
  title?: string
  onConfirm: (seconds: number) => void
  onOpenSettings?: () => void
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

export function RestTimerKeypadDrawer({
  open,
  onOpenChange,
  initialSeconds,
  title,
  onConfirm,
  onOpenSettings,
}: RestTimerKeypadDrawerProps) {
  const { t } = useI18n()
  const [seconds, setSeconds] = useState(initialSeconds)
  const [rawDigits, setRawDigits] = useState<string | null>(null)
  /**
   * Typed or adjusted since the keypad opened. Until then it follows the running timer;
   * after, the timer ticking every second must not erase what is being typed.
   */
  const [edited, setEdited] = useState(false)

  useEffect(() => {
    if (!open) return
    setRawDigits(null)
    setEdited(false)
  }, [open])

  useEffect(() => {
    if (open && !edited) setSeconds(Math.max(5, initialSeconds))
  }, [open, edited, initialSeconds])

  const display =
    rawDigits !== null
      ? {
          minutes: rawDigits.padStart(4, '0').slice(0, 2),
          seconds: rawDigits.padStart(4, '0').slice(2, 4),
        }
      : secondsToKeypadDisplay(seconds)

  const handleDigit = (digit: string) => {
    const nextDigits = ((rawDigits ?? '') + digit).slice(-4)
    setEdited(true)
    setRawDigits(nextDigits)
    setSeconds(parseKeypadDigitsToSeconds(nextDigits))
  }

  const handleBackspace = () => {
    setEdited(true)
    if (rawDigits !== null) {
      const trimmed = rawDigits.slice(0, -1)
      setRawDigits(trimmed)
      setSeconds(parseKeypadDigitsToSeconds(trimmed))
      return
    }
    const { minutes, seconds: secs } = secondsToKeypadDisplay(seconds)
    const current = `${minutes}${secs}`.replace(/^0+/, '')
    const trimmed = current.slice(0, -1)
    setRawDigits(trimmed)
    setSeconds(parseKeypadDigitsToSeconds(trimmed))
  }

  const handleDelta = (delta: number) => {
    const base =
      rawDigits !== null ? parseKeypadDigitsToSeconds(rawDigits) : seconds
    const next = Math.max(5, Math.min(5999, base + delta))
    setEdited(true)
    setRawDigits(null)
    setSeconds(next)
  }

  const handleConfirm = () => {
    const resolved =
      rawDigits !== null ? parseKeypadDigitsToSeconds(rawDigits) : seconds
    onConfirm(Math.max(5, resolved || initialSeconds || 60))
    onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} data-rest-keypad="true">
      <Drawer.Title className="sr-only">
        {title ?? t('Régler le chronomètre de repos', 'Set rest timer')}
      </Drawer.Title>
      <Drawer.Description className="sr-only">
        {t(
          'Saisir la durée en minutes et secondes ou ajuster par paliers de 30 secondes',
          'Enter the duration in minutes and seconds or adjust in 30-second steps',
        )}
      </Drawer.Description>

      {/* Barre supérieure : titre optionnel + accès Paramètres ⚙ + Fermer × */}
      <div className="flex items-center justify-between">
        <span className="truncate text-xs font-medium text-zinc-400">
          {title ?? ''}
        </span>
        <div className="flex items-center gap-2">
          {onOpenSettings && (
            <IconButton
              icon={Settings}
              label={t('Paramètres du chronomètre', 'Timer settings')}
              size="md"
              className="text-zinc-200"
              onClick={() => {
                onOpenChange(false)
                onOpenSettings()
              }}
            />
          )}
          <IconButton
            icon={X}
            label={t('Fermer le clavier chronomètre', 'Close timer keypad')}
            size="md"
            className="text-zinc-300"
            onClick={() => onOpenChange(false)}
          />
        </div>
      </div>

      {/* Affichage géant -30 s | MM : SS | +30 s */}
      <div className="my-5 flex items-center justify-between gap-3 px-1">
        <button
          type="button"
          onClick={() => handleDelta(-30)}
          className="flex h-10 min-w-[68px] items-center justify-center rounded-full border border-white/[0.08] bg-[#16161b] px-3 text-xs font-semibold text-zinc-200 tabular-nums transition-transform active:scale-95"
        >
          -30 s
        </button>

        <div className="flex items-start gap-2.5 text-center tabular-nums">
          <div>
            <p className="text-[42px] leading-none font-normal tracking-tight text-white">
              {display.minutes}
            </p>
            <p className="mt-1.5 text-[11px] text-zinc-500">{t('Minutes', 'Minutes')}</p>
          </div>
          <span className="pt-1 text-[34px] leading-none font-light text-zinc-500">
            :
          </span>
          <div>
            <p className="text-[42px] leading-none font-normal tracking-tight text-white">
              {display.seconds}
            </p>
            <p className="mt-1.5 text-[11px] text-zinc-500">
              {t('Secondes', 'Seconds')}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleDelta(30)}
          className="flex h-10 min-w-[68px] items-center justify-center rounded-full border border-white/[0.08] bg-[#16161b] px-3 text-xs font-semibold text-zinc-200 tabular-nums transition-transform active:scale-95"
        >
          +30 s
        </button>
      </div>

      {/* Pavé numérique tactile 3×4 façon StrengthLog */}
      <div className="grid grid-cols-3 gap-2 pb-2">
        {KEYPAD_DIGITS.map((digit) => (
          <button
            key={digit}
            type="button"
            onClick={() => handleDigit(digit)}
            className="flex h-12 items-center justify-center rounded-2xl border border-white/[0.06] bg-[#16161b] text-[18px] font-medium text-white tabular-nums transition-colors active:scale-[0.97] active:bg-white/[0.12]"
          >
            {digit}
          </button>
        ))}

        <button
          type="button"
          onClick={handleBackspace}
          aria-label={t('Effacer un chiffre', 'Delete digit')}
          className="flex h-12 items-center justify-center rounded-2xl border border-white/[0.06] bg-[#16161b] text-zinc-300 transition-colors active:scale-[0.97] active:bg-white/[0.12]"
        >
          <Delete className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => handleDigit('0')}
          className="flex h-12 items-center justify-center rounded-2xl border border-white/[0.06] bg-[#16161b] text-[18px] font-medium text-white tabular-nums transition-colors active:scale-[0.97] active:bg-white/[0.12]"
        >
          0
        </button>

        <button
          type="button"
          onClick={handleConfirm}
          aria-label={t('Valider la durée', 'Confirm duration')}
          className="flex h-12 items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.12] text-emerald-400 transition-colors active:scale-[0.97] active:bg-emerald-500/20"
        >
          <Check className="h-5 w-5" strokeWidth={2.6} />
        </button>
      </div>
    </Sheet>
  )
}
