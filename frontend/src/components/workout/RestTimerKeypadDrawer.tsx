import { useEffect, useState } from 'react'
import { Check, Delete, Settings, X } from 'lucide-react'
import { Drawer } from 'vaul'
import { AppDrawerPortal } from '@/components/layout/AppDrawerPortal'
import { useI18n } from '@/lib/i18n'
import {
  parseKeypadDigitsToSeconds,
  secondsToKeypadDisplay,
} from '@/lib/workoutTools'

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
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <AppDrawerPortal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs" />
        <Drawer.Content
          data-rest-keypad="true"
          className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-md rounded-t-[28px] border-t border-white/[0.08] bg-[#0a0a0d] px-4 pt-3 pb-safe outline-none"
        >
          <div className="mx-auto mb-2.5 h-1.5 w-10 rounded-full bg-white/15" />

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
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false)
                    onOpenSettings()
                  }}
                  aria-label={t('Paramètres du chronomètre', 'Timer settings')}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-[#16161b] text-zinc-200 transition-transform active:scale-90"
                >
                  <Settings className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label={t('Fermer le clavier chronomètre', 'Close timer keypad')}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-[#16161b] text-zinc-300 transition-transform active:scale-90"
              >
                <X className="h-4 w-4" />
              </button>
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
        </Drawer.Content>
      </AppDrawerPortal>
    </Drawer.Root>
  )
}
