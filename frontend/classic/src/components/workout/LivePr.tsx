import { Trophy } from 'lucide-react'
import { useI18n } from '@/lib/i18n'
import { cn, formatFrenchNumber } from '@/lib/utils'
import type { PrBest } from '../../../../src/lib/livePr'

/**
 * Live records during a workout (classic Bento look: amber on black).
 * Logic in src/lib/livePr, shared with the Material interface.
 */

/** "PR" pill on the corner of a set badge: filled = record set, outlined = next set would be one. */
export function PrSetBadge({ kind }: { kind: 'hit' | 'candidate' }) {
  const { t } = useI18n()
  return (
    <span
      data-pr-badge={kind}
      aria-label={kind === 'hit' ? t('Record battu', 'New record') : t('Cette série serait un record', 'This set would be a record')}
      className={cn(
        'pointer-events-none absolute -top-2 -right-3 rounded-full border px-1 text-[8.5px] leading-[13px] font-bold tracking-wide',
        kind === 'hit'
          ? 'border-[#141416] bg-amber-300 text-black'
          : 'border-amber-300/80 bg-[#141416] text-amber-300',
      )}
    >
      PR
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

/** Weight text color when the next set would beat the record. */
export const PR_CANDIDATE_TEXT = 'text-amber-300'

/** Small trophy after the unit of a set that would be a record (absolute: the columns don't move). */
export function PrCandidateMark() {
  const { t } = useI18n()
  return (
    <Trophy
      data-pr-candidate
      aria-label={t('Cette série serait un record', 'This set would be a record')}
      className="pointer-events-none absolute top-1/2 -right-4 h-3 w-3 -translate-y-1/2 text-amber-300"
    />
  )
}
