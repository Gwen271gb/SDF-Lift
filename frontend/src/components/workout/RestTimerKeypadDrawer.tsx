import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { Button } from '@/components/ui/Button'
import { usePressShape } from '@/components/ui/pressShape'
import { cn } from '@/lib/utils'
import { useEffect, useState } from 'react'
import { Check, Delete, Settings, SkipForward, X } from 'lucide-react'
import { Drawer } from 'vaul'
import { useI18n } from '@/lib/i18n'
import {
  formatRestMMSS,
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
  /**
   * Rest already started: its starting duration and where it is now, shown in
   * small under the clock (the big digits are what gets typed).
   */
  runningRest?: { durationSeconds: number; currentSeconds: number; countUp: boolean }
  /** Ends the current rest (like the notification's Skip). */
  onSkip?: () => void
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

export function RestTimerKeypadDrawer({
  open,
  onOpenChange,
  initialSeconds,
  title,
  onConfirm,
  onOpenSettings,
  runningRest,
  onSkip,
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
      <div className="flex items-center justify-between gap-2">
        {onSkip ? (
          <Button
            variant="tonal"
            size="sm"
            icon={SkipForward}
            onClick={() => {
              onSkip()
              onOpenChange(false)
            }}
          >
            {t('Passer le repos', 'Skip rest')}
          </Button>
        ) : (
          <span className="truncate text-body-small font-medium text-on-surface-variant">
            {title ?? ''}
          </span>
        )}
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

      {/* Expressive clock display: big digit containers (like M3 time pickers) */}
      <div className="my-5 flex items-start justify-center gap-2 tabular-nums">
        <div className="text-center">
          <div className="flex h-[104px] w-[128px] items-center justify-center rounded-[28px] bg-primary-container text-[64px] leading-none font-[600] text-on-primary-container">
            {display.minutes}
          </div>
          <p className="mt-2 text-label-large text-on-surface-variant">{t('Minutes', 'Minutes')}</p>
        </div>
        <span className="flex h-[104px] items-center text-[56px] leading-none font-[600] text-on-surface">:</span>
        <div className="text-center">
          <div className="flex h-[104px] w-[128px] items-center justify-center rounded-[28px] bg-surface-container-highest text-[64px] leading-none font-[600] text-on-surface">
            {display.seconds}
          </div>
          <p className="mt-2 text-label-large text-on-surface-variant">{t('Secondes', 'Seconds')}</p>
        </div>
      </div>

      {runningRest && (
        <p data-rest-started-from className="-mt-2 mb-4 text-center text-body-medium text-on-surface-variant/80 tabular-nums">
          {runningRest.countUp
            ? t('Objectif', 'Target')
            : t('Lancé sur', 'Started at')}{' '}
          {formatRestMMSS(runningRest.durationSeconds)}
          {' · '}
          {runningRest.countUp ? t('écoulé', 'elapsed') : t('reste', 'left')}{' '}
          {formatRestMMSS(runningRest.currentSeconds)}
        </p>
      )}

      <div className="mb-4 grid grid-cols-2 gap-2">
        <Button variant="tonal" size="sm" onClick={() => handleDelta(-30)} className="tabular-nums">
          -30 s
        </Button>
        <Button variant="tonal" size="sm" onClick={() => handleDelta(30)} className="tabular-nums">
          +30 s
        </Button>
      </div>

      {/* Keypad: pill keys that morph to a rounded square when pressed */}
      <div className="grid grid-cols-3 gap-2 pb-2">
        {KEYPAD_DIGITS.map((digit) => (
          <KeypadKey key={digit} onClick={() => handleDigit(digit)}>
            {digit}
          </KeypadKey>
        ))}
        <KeypadKey
          tone="secondary"
          onClick={handleBackspace}
          aria-label={t('Effacer un chiffre', 'Delete digit')}
        >
          <Delete className="h-6 w-6" />
        </KeypadKey>
        <KeypadKey onClick={() => handleDigit('0')}>0</KeypadKey>
        <KeypadKey
          tone="primary"
          haptic="confirm"
          onClick={handleConfirm}
          aria-label={t('Valider la durée', 'Confirm duration')}
        >
          <Check className="h-7 w-7" strokeWidth={2.6} />
        </KeypadKey>
      </div>
    </Sheet>
  )
}

function KeypadKey({
  tone = 'neutral',
  haptic,
  children,
  ...props
}: {
  tone?: 'neutral' | 'secondary' | 'primary'
  haptic?: 'confirm'
  children: ReactNode
  onClick: () => void
  'aria-label'?: string
}) {
  const shape = usePressShape({ height: 64, rest: 'corner-full', pressed: 'corner-medium' })
  return (
    <motion.button
      type="button"
      {...shape}
      {...props}
      data-haptic={haptic}
      className={cn(
        'state-layer flex h-16 items-center justify-center text-headline-small-emphasized tabular-nums',
        tone === 'primary'
          ? 'bg-primary text-on-primary'
          : tone === 'secondary'
            ? 'bg-secondary-container text-on-secondary-container'
            : 'bg-surface-container-highest text-on-surface',
      )}
    >
      {children}
    </motion.button>
  )
}
