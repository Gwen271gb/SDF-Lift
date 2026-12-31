import type { ReactNode } from 'react'
import { MaterialShape } from '@/components/ui/MaterialShape'
import { Badge } from '@/components/ui/Badge'
import { useI18n } from '@/lib/i18n'
import { cn, formatFrenchNumber } from '@/lib/utils'

export interface SetRowProps {
  /** 1-based set number. */
  index: number
  weightKg: number
  reps: number
  setType?: 'working' | 'warmup' | 'dropset' | string
  rir?: number
  /** Supporting line (estimated 1RM…). */
  supporting?: ReactNode
  note?: string
  className?: string
}

/**
 * One logged set, as an item of an `m3-list`: set number on a shape (warm-up
 * sets on a tertiary one), load × reps emphasized, 1RM and tags.
 */
export function SetRow({ index, weightKg, reps, setType, rir, supporting, note, className }: SetRowProps) {
  const { t } = useI18n()
  const warmup = setType === 'warmup'
  return (
    <div className={cn('flex min-h-14 items-center gap-3.5 px-4 py-2', className)}>
      <MaterialShape
        shape={warmup ? 'cookie4' : 'circle'}
        fill={warmup ? 'fill-tertiary-container' : 'fill-secondary-container'}
        className={cn(
          'h-9 w-9 text-label-large-emphasized tabular-nums',
          warmup ? 'text-on-tertiary-container' : 'text-on-secondary-container',
        )}
      >
        {warmup ? t('É', 'W') : index}
      </MaterialShape>
      <div className="min-w-0 flex-1">
        <p className="text-title-medium tabular-nums text-on-surface">
          {formatFrenchNumber(weightKg)} <span className="text-body-medium text-on-surface-variant">kg</span> × {reps}{' '}
          <span className="text-body-medium text-on-surface-variant">reps</span>
        </p>
        {supporting && <p className="text-body-small text-on-surface-variant tabular-nums">{supporting}</p>}
        {note && <p className="mt-0.5 text-body-small italic text-on-surface-variant">{note}</p>}
      </div>
      <div className="flex shrink-0 flex-wrap justify-end gap-1">
        {warmup && <Badge tone="tertiary">{t('Échauff.', 'Warm-up')}</Badge>}
        {setType === 'dropset' && <Badge tone="primary">Drop set</Badge>}
        {rir !== undefined && <Badge>RIR {rir}</Badge>}
      </div>
    </div>
  )
}
