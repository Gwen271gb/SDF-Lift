import { Trophy } from 'lucide-react'
import { useI18n } from '@/lib/i18n'
import type { PrBest } from '@/lib/livePr'
import { cn, formatFrenchNumber } from '@/lib/utils'

/**
 * Live records during a workout (Material 3). Logic in lib/livePr, shared with
 * the classic interface, which has its own look for these components.
 */

/** "PR" pill on the corner of a set badge: filled = record set, outlined = next set would be one. */
export function PrSetBadge({ kind }: { kind: 'hit' | 'candidate' }) {
  const { t } = useI18n()
  return (
    <span
      data-pr-badge={kind}
      aria-label={kind === 'hit' ? t('Record battu', 'New record') : t('Cette série serait un record', 'This set would be a record')}
      className={cn(
        'pointer-events-none absolute -top-1.5 -right-2.5 rounded-full px-1.5 py-px text-[9px] leading-[14px] font-extrabold tracking-wide',
        kind === 'hit'
          ? 'bg-warning text-on-warning ring-2 ring-surface-container-low'
          : 'bg-surface-container-high text-warning ring-[1.5px] ring-warning',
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

/** Weight text color when the next set would beat the record. */
export const PR_CANDIDATE_TEXT = 'text-warning'

/** Small trophy after the unit of a set that would be a record (absolute: the columns don't move). */
export function PrCandidateMark() {
  const { t } = useI18n()
  return (
    <Trophy
      data-pr-candidate
      aria-label={t('Cette série serait un record', 'This set would be a record')}
      className="pointer-events-none absolute top-1/2 -right-5 h-3.5 w-3.5 -translate-y-1/2 text-warning"
    />
  )
}
