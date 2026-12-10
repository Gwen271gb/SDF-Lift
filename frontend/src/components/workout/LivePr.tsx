import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Trophy } from 'lucide-react'
import { MaterialShape } from '@/components/ui/MaterialShape'
import { useI18n } from '@/lib/i18n'
import type { PrBest } from '@/lib/livePr'
import { usePrCelebration } from '@/lib/usePrCelebration'
import { cn, formatFrenchNumber } from '@/lib/utils'
import { springs } from '@/theme'

/**
 * Live records during a workout (Material 3 Expressive). Logic in lib/livePr,
 * shared with the classic interface, which has its own look for these components.
 */

/**
 * "PR" pill on the corner of a set badge: filled = record set, outlined = the
 * set would be one. Always rendered (null kind = nothing) so it sees the set
 * turn into a record: then the pill pops and an Expressive burst spins out.
 */
export function PrSetBadge({ setId, kind }: { setId: string; kind: 'hit' | 'candidate' | null }) {
  const { t } = useI18n()
  const reduce = useReducedMotion()
  const celebrate = usePrCelebration(`badge:${setId}`, kind === 'hit') && !reduce
  if (!kind) return null
  return (
    <span className="pointer-events-none absolute -top-1.5 -right-2.5">
      {celebrate && (
        <motion.span
          aria-hidden="true"
          className="absolute top-1/2 left-1/2 -mt-5 -ml-5 h-10 w-10"
          initial={{ scale: 0.2, rotate: 0, opacity: 0.85 }}
          animate={{ scale: 1.5, rotate: 120, opacity: 0 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        >
          <MaterialShape shape="burst" fill="fill-warning" className="h-10 w-10" />
        </motion.span>
      )}
      <motion.span
        key={celebrate ? 'pop' : 'rest'}
        data-pr-badge={kind}
        aria-label={kind === 'hit' ? t('Record battu', 'New record') : t('Cette série serait un record', 'This set would be a record')}
        initial={celebrate ? { scale: 0.3, rotate: -30 } : false}
        animate={celebrate ? { scale: [0.3, 1.5, 0.9, 1.1, 1], rotate: [-30, 16, -8, 4, 0] } : { scale: 1, rotate: 0 }}
        transition={celebrate ? { duration: 0.75, ease: 'easeOut' } : springs.fastSpatial}
        className={cn(
          'relative block rounded-full px-1.5 py-px text-[9px] leading-[14px] font-extrabold tracking-wide',
          kind === 'hit'
            ? 'bg-warning text-on-warning ring-2 ring-surface-container-low'
            : 'bg-surface-container-high text-warning ring-[1.5px] ring-warning',
        )}
      >
        PR
      </motion.span>
    </span>
  )
}

/** Discreet line under the exercise name: the record to beat. */
export function PrRecordLine({ record }: { record: PrBest }) {
  const { t } = useI18n()
  if (!record.top) return null
  return (
    <p data-pr-record className="flex items-center gap-1.5 px-4 pb-1 text-label-medium text-on-surface-variant tabular-nums">
      <Trophy className="h-3.5 w-3.5 shrink-0 text-outline" />
      <span>{t('Record :', 'Record:')}</span>
      <span className="font-semibold text-on-surface">
        {formatFrenchNumber(record.top.weightKg)} kg × {record.top.reps}
      </span>
      <span className="text-outline">·</span>
      <span>{t('1RM est.', 'Est. 1RM')}</span>
      <span className="font-semibold text-on-surface">{formatFrenchNumber(record.e1rm)} kg</span>
    </p>
  )
}

/** Weight text color of a record set (done, or the set that would be one). */
export const PR_CANDIDATE_TEXT = 'text-warning'

/**
 * Weight cell of a set in "highlighted weight" mode: an empty trophy when the
 * set would be a record, filled once done. When the set turns into a record
 * the trophy wiggles and fills up, and the weight gets a shine (index.css).
 */
export function PrWeightCell({
  setId,
  mark,
  className,
  children,
}: {
  setId: string
  mark: 'candidate' | 'done' | null
  className?: string
  children: ReactNode
}) {
  const { t } = useI18n()
  const reduce = useReducedMotion()
  const celebrate = usePrCelebration(`weight:${setId}`, mark === 'done') && !reduce
  return (
    <div className={cn('relative', className)} data-pr-shine={celebrate ? '' : undefined}>
      {children}
      {mark && (
        <motion.span
          data-pr-trophy={mark}
          role="img"
          aria-label={mark === 'done' ? t('Record battu', 'New record') : t('Cette série serait un record', 'This set would be a record')}
          className="pointer-events-none absolute top-1/2 -right-5 -mt-[7px] h-3.5 w-3.5 text-warning"
          initial={false}
          animate={celebrate ? { rotate: [0, -24, 18, -10, 6, 0], scale: [1, 1.4, 1.25, 1.1, 1.05, 1] } : { rotate: 0, scale: 1 }}
          transition={celebrate ? { duration: 0.8, ease: 'easeInOut' } : springs.fastSpatial}
        >
          <Trophy className="absolute inset-0 h-full w-full" />
          <motion.span
            className="absolute inset-0"
            initial={false}
            animate={{ clipPath: mark === 'done' ? 'inset(0% 0% 0% 0%)' : 'inset(100% 0% 0% 0%)' }}
            transition={celebrate ? { duration: 0.55, delay: 0.15, ease: 'easeOut' } : { duration: 0 }}
          >
            <Trophy className="h-full w-full" fill="currentColor" />
          </motion.span>
        </motion.span>
      )}
    </div>
  )
}
