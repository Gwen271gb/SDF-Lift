import type { ReactNode } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ArrowRight, Delete, Minus, Plus } from 'lucide-react'
import { usePressShape } from '@/components/ui/pressShape'
import { useAppData } from '@/store/AppDataContext'
import { useI18n } from '@/lib/i18n'
import { BackPriority, useBackHandler } from '@/lib/backStack'
import { cn } from '@/lib/utils'
import { useSetKeypad, type KeypadKey } from '@/lib/setKeypad'

const DIGITS: KeypadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

/**
 * In-app keypad for a set's weight / reps (Material 3), shown above the rest
 * timer bar while a set field is being typed. Logic: src/lib/setKeypad.ts.
 */
export function SetKeypad() {
  const { activeSession, activeSessionOpen, updateActiveSet, settings } = useAppData()
  const { t } = useI18n()
  const overload = settings.defaultOverload
  const keypad = useSetKeypad({
    entries: activeSession?.entries ?? [],
    enabled: Boolean(activeSession && activeSessionOpen),
    steps: { weight: overload?.weightStepKg || 2.5, reps: overload?.repStep || 1 },
    commit: (target, value) =>
      updateActiveSet(target.exerciseId, target.setId, target.field === 'weight' ? { weightKg: value } : { reps: value }),
  })
  useBackHandler(keypad.open, keypad.close, BackPriority.sheet)

  const isWeight = keypad.target?.field === 'weight'
  const unit = isWeight ? 'kg' : 'reps'

  return (
    <AnimatePresence initial={false}>
      {keypad.open && (
        <motion.div
          key="set-keypad"
          data-set-keypad="true"
          role="group"
          aria-label={t('Clavier de saisie', 'Number keypad')}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.18, ease: [0.05, 0.7, 0.1, 1] }}
          className="rounded-[28px] bg-surface-container-high p-2 shadow-lg"
        >
          <div className="mb-2 flex items-center gap-2 px-1 pt-1">
            <StepChip
              label={t(`Retirer ${keypad.stepLabel} ${unit}`, `Remove ${keypad.stepLabel} ${unit}`)}
              onClick={() => keypad.step(-1)}
            >
              <Minus className="h-4 w-4" strokeWidth={2.6} />
              {keypad.stepLabel}
            </StepChip>
            <StepChip
              label={t(`Ajouter ${keypad.stepLabel} ${unit}`, `Add ${keypad.stepLabel} ${unit}`)}
              onClick={() => keypad.step(1)}
            >
              <Plus className="h-4 w-4" strokeWidth={2.6} />
              {keypad.stepLabel}
            </StepChip>
            <span className="flex-1" />
            {keypad.hasNext && (
              <button
                type="button"
                onClick={keypad.next}
                className="state-layer flex h-10 items-center gap-1.5 rounded-full px-3 text-label-large-emphasized text-primary"
              >
                {t('Suivant', 'Next')}
                <ArrowRight className="h-4 w-4" strokeWidth={2.4} />
              </button>
            )}
            <button
              type="button"
              data-haptic="confirm"
              onClick={keypad.close}
              className="state-layer h-10 rounded-full bg-primary px-5 text-label-large-emphasized text-on-primary"
            >
              OK
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {DIGITS.map((d) => (
              <Key key={d} onClick={() => keypad.press(d)}>
                {d}
              </Key>
            ))}
            <Key
              onClick={() => keypad.press(',')}
              disabled={!isWeight}
              aria-label={t('Virgule', 'Decimal point')}
            >
              ,
            </Key>
            <Key onClick={() => keypad.press('0')}>0</Key>
            <Key tone="secondary" onClick={() => keypad.press('back')} aria-label={t('Effacer', 'Delete')}>
              <Delete className="h-6 w-6" />
            </Key>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function StepChip({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="state-layer flex h-10 items-center gap-1 rounded-full bg-secondary-container px-3 text-label-large-emphasized text-on-secondary-container tabular-nums"
    >
      {children}
    </button>
  )
}

function Key({
  tone = 'neutral',
  disabled,
  children,
  ...props
}: {
  tone?: 'neutral' | 'secondary'
  disabled?: boolean
  children: ReactNode
  onClick: () => void
  'aria-label'?: string
}) {
  const shape = usePressShape({ height: 52, rest: 'corner-full', pressed: 'corner-medium' })
  return (
    <motion.button
      type="button"
      {...shape}
      {...props}
      disabled={disabled}
      className={cn(
        'state-layer flex h-[52px] items-center justify-center text-headline-small-emphasized tabular-nums disabled:opacity-30',
        tone === 'secondary'
          ? 'bg-secondary-container text-on-secondary-container'
          : 'bg-surface-container-highest text-on-surface',
      )}
    >
      {children}
    </motion.button>
  )
}
