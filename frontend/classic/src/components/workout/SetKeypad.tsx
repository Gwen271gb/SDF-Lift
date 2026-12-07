import type { ReactNode } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ArrowRight, Delete, Minus, Plus } from 'lucide-react'
import { useAppData } from '@/store/AppDataContext'
import { useI18n } from '@/lib/i18n'
import { BackPriority, useBackHandler } from '@/lib/backStack'
import { cn } from '@/lib/utils'
import { useSetKeypad, type KeypadKey } from '../../../../src/lib/setKeypad'

const DIGITS: KeypadKey[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9']

/**
 * In-app keypad for a set's weight / reps (classic Bento look), shown above
 * the rest timer bar while a set field is being typed. Logic: src/lib/setKeypad.ts.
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
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="rounded-[26px] border border-white/[0.08] bg-[#0d0d10] p-2 shadow-2xl"
        >
          <div className="mb-2 flex items-center gap-2 px-1 pt-1">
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
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {DIGITS.map((d) => (
              <Key key={d} onClick={() => keypad.press(d)}>
                {d}
              </Key>
            ))}
            <Key onClick={() => keypad.press(',')} disabled={!isWeight} aria-label={t('Virgule', 'Decimal point')}>
              ,
            </Key>
            <Key onClick={() => keypad.press('0')}>0</Key>
            <Key onClick={() => keypad.press('back')} aria-label={t('Effacer', 'Delete')}>
              <Delete className="h-5 w-5 text-zinc-300" />
            </Key>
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
