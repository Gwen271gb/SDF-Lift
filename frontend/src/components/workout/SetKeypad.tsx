import type { ReactNode } from 'react'
import { motion, AnimatePresence, useReducedMotion, type Variants } from 'motion/react'
import { springs } from '@/theme'
import { ArrowRight, Delete, Minus, Plus } from 'lucide-react'
import { usePressShape } from '@/components/ui/pressShape'
import { useAppData } from '@/store/AppDataContext'
import { useI18n } from '@/lib/i18n'
import { BackPriority, useBackHandler } from '@/lib/backStack'
import { cn } from '@/lib/utils'
import { useSetKeypad, type KeypadKey } from '@/lib/setKeypad'

const DIGITS: KeypadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

/** Opening: the panel rises with a spring, then its keys pop in one after another. */
const panelVariants: Variants = {
  hidden: { opacity: 0, y: 48, scale: 0.94 },
  shown: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { ...springs.defaultSpatial, opacity: { duration: 0.15 }, delayChildren: 0.04, staggerChildren: 0.018 },
  },
  // Closing is quick and plain: the navigation only comes back once it is over.
  exit: { opacity: 0, y: 32, scale: 0.97, transition: { duration: 0.12, ease: [0.3, 0, 0.8, 0.15] } },
}

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.85 },
  shown: { opacity: 1, y: 0, scale: 1, transition: springs.fastSpatial },
}

const reducedVariants: Variants = {
  hidden: { opacity: 0 },
  shown: { opacity: 1, transition: { duration: 0.12 } },
  exit: { opacity: 0, transition: { duration: 0.1 } },
}

/**
 * In-app keypad for a set's weight / reps (Material 3), shown above the rest
 * timer bar while a set field is being typed. Logic: src/lib/setKeypad.ts.
 * `onExitComplete`: the closing animation is over (the navigation can come back).
 */
export function SetKeypad({ onExitComplete }: { onExitComplete?: () => void }) {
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
  const reduceMotion = useReducedMotion()
  const item = reduceMotion ? undefined : itemVariants

  return (
    <AnimatePresence initial={false} onExitComplete={onExitComplete}>
      {keypad.open && (
        <motion.div
          key="set-keypad"
          data-set-keypad="true"
          role="group"
          aria-label={t('Clavier de saisie', 'Number keypad')}
          variants={reduceMotion ? reducedVariants : panelVariants}
          initial="hidden"
          animate="shown"
          exit="exit"
          style={{ transformOrigin: '50% 100%' }}
          className="rounded-[28px] bg-surface-container-high p-2 shadow-lg"
        >
          <motion.div variants={item} className="mb-2 flex items-center gap-2 px-1 pt-1">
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
          </motion.div>

          <div className="grid grid-cols-3 gap-1.5">
            {DIGITS.map((d) => (
              <motion.div key={d} variants={item} className="grid">
                <Key onClick={() => keypad.press(d)}>{d}</Key>
              </motion.div>
            ))}
            <motion.div variants={item} className="grid">
              <Key
                onClick={() => keypad.press(',')}
                disabled={!isWeight}
                aria-label={t('Virgule', 'Decimal point')}
              >
                ,
              </Key>
            </motion.div>
            <motion.div variants={item} className="grid">
              <Key onClick={() => keypad.press('0')}>0</Key>
            </motion.div>
            <motion.div variants={item} className="grid">
              <Key tone="secondary" onClick={() => keypad.press('back')} aria-label={t('Effacer', 'Delete')}>
                <Delete className="h-6 w-6" />
              </Key>
            </motion.div>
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
