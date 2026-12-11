import type { ReactNode } from 'react'
import { motion, AnimatePresence, useReducedMotion, type Variants } from 'motion/react'
import { ArrowRight, Delete, Minus, Plus } from 'lucide-react'
import { useAppData } from '@/store/AppDataContext'
import { useI18n } from '@/lib/i18n'
import { BackPriority, useBackHandler } from '@/lib/backStack'
import { cn } from '@/lib/utils'
import { useSetKeypad, type KeypadKey } from '../../../../src/lib/setKeypad'

const DIGITS: KeypadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

/** Opening: the panel rises with a spring, then its keys pop in one after another. */
const panelVariants: Variants = {
  hidden: { opacity: 0, y: 48, scale: 0.94 },
  shown: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: 'spring',
      stiffness: 420,
      damping: 32,
      opacity: { duration: 0.15 },
      delayChildren: 0.04,
      staggerChildren: 0.018,
    },
  },
  // Closing is quick and plain: the navigation only comes back once it is over.
  exit: { opacity: 0, y: 32, scale: 0.97, transition: { duration: 0.12, ease: [0.3, 0, 0.8, 0.15] } },
}

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.85 },
  shown: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 700, damping: 34 } },
}

const reducedVariants: Variants = {
  hidden: { opacity: 0 },
  shown: { opacity: 1, transition: { duration: 0.12 } },
  exit: { opacity: 0, transition: { duration: 0.1 } },
}

/**
 * In-app keypad for a set's weight / reps (classic Bento look), shown above
 * the rest timer bar while a set field is being typed. Logic: src/lib/setKeypad.ts.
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
          className="rounded-[26px] border border-white/[0.08] bg-[#0d0d10] p-2 shadow-2xl"
        >
          <motion.div variants={item} className="mb-2 flex items-center gap-2 px-1 pt-1">
            <Chip
              label={t(`Retirer ${keypad.stepLabel} ${unit}`, `Remove ${keypad.stepLabel} ${unit}`)}
              onClick={() => keypad.step(-1)}
            >
              <Minus className="h-3.5 w-3.5" strokeWidth={2.6} />
              {keypad.stepLabel}
            </Chip>
            <Chip
              label={t(`Ajouter ${keypad.stepLabel} ${unit}`, `Add ${keypad.stepLabel} ${unit}`)}
              onClick={() => keypad.step(1)}
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
              {keypad.stepLabel}
            </Chip>
            <span className="flex-1" />
            {keypad.hasNext && (
              <button
                type="button"
                onClick={keypad.next}
                className="flex h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold text-zinc-200 active:scale-95"
              >
                {t('Suivant', 'Next')}
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.4} />
              </button>
            )}
            <button
              type="button"
              data-haptic="confirm"
              onClick={keypad.close}
              className="h-9 rounded-full bg-white px-4 text-xs font-bold text-black active:scale-95"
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
              <Key onClick={() => keypad.press(',')} disabled={!isWeight} aria-label={t('Virgule', 'Decimal point')}>
                ,
              </Key>
            </motion.div>
            <motion.div variants={item} className="grid">
              <Key onClick={() => keypad.press('0')}>0</Key>
            </motion.div>
            <motion.div variants={item} className="grid">
              <Key onClick={() => keypad.press('back')} aria-label={t('Effacer', 'Delete')}>
                <Delete className="h-5 w-5 text-zinc-300" />
              </Key>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function Chip({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex h-9 items-center gap-1 rounded-full border border-white/[0.08] bg-[#16161b] px-3 text-xs font-semibold text-zinc-200 tabular-nums transition-transform active:scale-95"
    >
      {children}
    </button>
  )
}

function Key({
  disabled,
  children,
  ...props
}: {
  disabled?: boolean
  children: ReactNode
  onClick: () => void
  'aria-label'?: string
}) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled}
      className={cn(
        'flex h-12 items-center justify-center rounded-2xl border border-white/[0.06] bg-[#16161b] text-[18px] font-medium text-white tabular-nums transition-colors active:scale-[0.97] active:bg-white/[0.12] disabled:opacity-30',
      )}
    >
      {children}
    </button>
  )
}
