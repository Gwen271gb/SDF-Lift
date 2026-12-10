import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Trophy } from 'lucide-react'
import { useI18n } from '@/lib/i18n'
import { cn, formatFrenchNumber } from '@/lib/utils'
import type { PrBest } from '../../../../src/lib/livePr'
import { usePrCelebration } from '../../../../src/lib/usePrCelebration'

/**
 * Live records during a workout (classic Bento look: amber on black, simple
 * sparkles). Logic in src/lib/livePr, shared with the Material interface.
 */

const SPARKS = [0, 60, 120, 180, 240, 300]

/**
 * "PR" pill on the corner of a set badge: filled = record set, outlined = the
 * set would be one. Always rendered (null kind = nothing) so it sees the set
 * turn into a record: then the pill pops and amber sparks fly out.
 */
export function PrSetBadge({ setId, kind }: { setId: string; kind: 'hit' | 'candidate' | null }) {
  const { t } = useI18n()
  const reduce = useReducedMotion()
  const celebrate = usePrCelebration(`badge:${setId}`, kind === 'hit') && !reduce
  if (!kind) return null
  return (
    <span className="pointer-events-none absolute -top-2 -right-3">
      {celebrate &&
        SPARKS.map((deg) => (
          <motion.span
            key={deg}
            aria-hidden="true"
            className="absolute top-1/2 left-1/2 -mt-[2px] -ml-[2px] h-1 w-1 rounded-full bg-amber-300"
            initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
            animate={{
              x: Math.cos((deg * Math.PI) / 180) * 18,
              y: Math.sin((deg * Math.PI) / 180) * 18,
              scale: 0.3,
              opacity: 0,
            }}
            transition={{ duration: 0.65, ease: 'easeOut', delay: 0.08 }}
          />
        ))}
      <motion.span
        key={celebrate ? 'pop' : 'rest'}
        data-pr-badge={kind}
        aria-label={kind === 'hit' ? t('Record battu', 'New record') : t('Cette série serait un record', 'This set would be a record')}
        initial={celebrate ? { scale: 0.3, y: 4 } : false}
        animate={celebrate ? { scale: [0.3, 1.45, 0.9, 1.08, 1], y: [4, -5, 1, 0, 0] } : { scale: 1, y: 0 }}
        transition={{ duration: celebrate ? 0.7 : 0.2, ease: 'easeOut' }}
        className={cn(
          'relative block rounded-full border px-1 text-[8.5px] leading-[13px] font-bold tracking-wide',
          kind === 'hit'
            ? 'border-[#141416] bg-amber-300 text-black'
            : 'border-amber-300/80 bg-[#141416] text-amber-300',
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
    <p data-pr-record className="flex items-center gap-1.5 px-3.5 pt-2 pb-0.5 text-[11.5px] text-zinc-500 tabular-nums">
      <Trophy className="h-3 w-3 shrink-0 text-zinc-500" />
      <span>{t('Record :', 'Record:')}</span>
      <span className="font-semibold text-zinc-200">
        {formatFrenchNumber(record.top.weightKg)} kg × {record.top.reps}
      </span>
      <span>·</span>
      <span>{t('1RM est.', 'Est. 1RM')}</span>
      <span className="font-semibold text-zinc-200">{formatFrenchNumber(record.e1rm)} kg</span>
    </p>
  )
}

/** Weight text color of a record set (done, or the set that would be one). */
export const PR_CANDIDATE_TEXT = 'text-amber-300'

/**
 * Weight cell of a set in "highlighted weight" mode: an empty trophy when the
 * set would be a record, filled once done. When the set turns into a record
 * the trophy hops and fills up, and the weight gets a shine (index.css).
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
          className="pointer-events-none absolute top-1/2 -right-4 -mt-1.5 h-3 w-3 text-amber-300"
          initial={false}
          animate={celebrate ? { y: [0, -6, 0, -2, 0], rotate: [0, -18, 14, -6, 0] } : { y: 0, rotate: 0 }}
          transition={{ duration: celebrate ? 0.75 : 0.2, ease: 'easeOut' }}
        >
          <Trophy className="absolute inset-0 h-full w-full" />
          <motion.span
            className="absolute inset-0"
            initial={false}
            animate={{ clipPath: mark === 'done' ? 'inset(0% 0% 0% 0%)' : 'inset(100% 0% 0% 0%)' }}
            transition={celebrate ? { duration: 0.5, delay: 0.2, ease: 'easeOut' } : { duration: 0 }}
          >
            <Trophy className="h-full w-full" fill="currentColor" />
          </motion.span>
        </motion.span>
      )}
    </div>
  )
}
