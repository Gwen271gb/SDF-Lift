import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'
import { springs } from '@/theme'

export interface RankedBarSegment {
  value: number
  /** Tailwind background class, e.g. `bg-primary`. */
  className: string
  label?: string
}

export interface RankedBarItem {
  key: string
  label: ReactNode
  /** Text shown at the end of the row (value + unit). */
  valueLabel: ReactNode
  segments: RankedBarSegment[]
}

export interface RankedBarListProps {
  items: RankedBarItem[]
  /** Value of a full-width bar (defaults to the largest total). */
  max?: number
  onSelect?: (key: string) => void
  className?: string
}

/**
 * Horizontal ranking with pill bars (M3 Expressive data viz): readable labels,
 * thick rounded bars, stacked segments separated by a 2dp gap.
 */
export function RankedBarList({ items, max, onSelect, className }: RankedBarListProps) {
  const reduce = useReducedMotion()
  const totals = items.map((it) => it.segments.reduce((a, s) => a + s.value, 0))
  const top = max ?? Math.max(1, ...totals)
  return (
    <ol className={cn('space-y-3', className)}>
      {items.map((item, i) => {
        const total = totals[i]
        const width = Math.max(0.06, total / top)
        const Row = onSelect ? 'button' : 'div'
        return (
          <li key={item.key}>
            <Row
              {...(onSelect ? { type: 'button' as const, onClick: () => onSelect(item.key) } : {})}
              className={cn('block w-full text-left', onSelect && 'rounded-[12px] active:opacity-80')}
            >
              <span className="mb-1.5 flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-body-large text-on-surface">{item.label}</span>
                <span className="shrink-0 text-title-small-emphasized text-on-surface tabular-nums">
                  {item.valueLabel}
                </span>
              </span>
              <span className="block h-3 w-full rounded-full bg-surface-container-highest">
                <motion.span
                  className="flex h-full gap-[2px] overflow-hidden rounded-full"
                  initial={reduce ? false : { width: 0 }}
                  animate={{ width: `${width * 100}%` }}
                  transition={{ ...springs.slowSpatial, delay: reduce ? 0 : i * 0.04 }}
                >
                  {item.segments
                    .filter((s) => s.value > 0)
                    .map((s, si) => (
                      <span
                        key={si}
                        title={s.label}
                        className={cn('h-full rounded-full', s.className)}
                        style={{ flexGrow: s.value, flexBasis: 0 }}
                      />
                    ))}
                </motion.span>
              </span>
            </Row>
          </li>
        )
      })}
    </ol>
  )
}
