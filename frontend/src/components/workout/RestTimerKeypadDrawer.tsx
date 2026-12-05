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

  useEffect(() => {
    if (!open) return
    setSeconds(Math.max(5, initialSeconds))
    setRawDigits(null)
  }, [open, initialSeconds])

  const display =
    rawDigits !== null
      ? {
          minutes: rawDigits.padStart(4, '0').slice(0, 2),
          seconds: rawDigits.padStart(4, '0').slice(2, 4),
        }
      : secondsToKeypadDisplay(seconds)

  const handleDigit = (digit: string) => {
    const nextDigits = ((rawDigits ?? '') + digit).slice(-4)
    setRawDigits(nextDigits)
    setSeconds(parseKeypadDigitsToSeconds(nextDigits))
  }

  const handleBackspace = () => {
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
        <span className="truncate text-body-small font-medium text-on-surface-variant">
          {title ?? ''}
        </span>
        <div className="flex items-center gap-2">
          {onOpenSettings && (
            <IconButton
              icon={Settings}
              label={t('Paramètres du chronomètre', 'Timer settings')}
              onClick={() => {
                onOpenChange(false)
                onOpenSettings()
              }}
            />
          )}
          <IconButton
            icon={X}
            label={t('Fermer le clavier chronomètre', 'Close timer keypad')}
            onClick={() => onOpenChange(false)}
          />
        </div>
      </div>

      {/* Affichage géant -30 s | MM : SS | +30 s */}
      <div className="my-5 flex items-center justify-between gap-3 px-1">
        <button
          type="button"
          onClick={() => handleDelta(-30)}
          className="flex h-10 min-w-[68px] items-center justify-center rounded-full border border-outline-variant/50 bg-surface-container px-3 text-body-small font-semibold text-on-surface tabular-nums transition-transform active:scale-95"
        >
          -30 s
        </button>

        <div className="flex items-start gap-2.5 text-center tabular-nums">
          <div>
            <p className="text-[42px] leading-none font-normal tracking-tight text-on-surface">
              {display.minutes}
            </p>
            <p className="mt-1.5 text-label-small text-outline">{t('Minutes', 'Minutes')}</p>
          </div>
          <span className="pt-1 text-display-small leading-none font-light text-outline">
            :
          </span>
          <div>
            <p className="text-[42px] leading-none font-normal tracking-tight text-on-surface">
              {display.seconds}
            </p>
            <p className="mt-1.5 text-label-small text-outline">
              {t('Secondes', 'Seconds')}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleDelta(30)}
          className="flex h-10 min-w-[68px] items-center justify-center rounded-full border border-outline-variant/50 bg-surface-container px-3 text-body-small font-semibold text-on-surface tabular-nums transition-transform active:scale-95"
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
            className="flex h-12 items-center justify-center rounded-2xl border border-outline-variant/50 bg-surface-container text-title-medium font-medium text-on-surface tabular-nums transition-colors active:scale-[0.97] active:bg-on-surface/[0.12]"
          >
            {digit}
          </button>
        ))}

        <button
          type="button"
          onClick={handleBackspace}
          aria-label={t('Effacer un chiffre', 'Delete digit')}
          className="flex h-12 items-center justify-center rounded-2xl border border-outline-variant/50 bg-surface-container text-on-surface-variant transition-colors active:scale-[0.97] active:bg-on-surface/[0.12]"
        >
          <Delete className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => handleDigit('0')}
          className="flex h-12 items-center justify-center rounded-2xl border border-outline-variant/50 bg-surface-container text-title-medium font-medium text-on-surface tabular-nums transition-colors active:scale-[0.97] active:bg-on-surface/[0.12]"
        >
          0
        </button>

        <button
          type="button"
          onClick={handleConfirm}
          aria-label={t('Valider la durée', 'Confirm duration')}
          className="flex h-12 items-center justify-center rounded-2xl border border-success/25 bg-success/[0.12] text-success transition-colors active:scale-[0.97] active:bg-success/20"
        >
          <Check className="h-5 w-5" strokeWidth={2.6} />
        </button>
      </div>
    </Sheet>
  )
}
