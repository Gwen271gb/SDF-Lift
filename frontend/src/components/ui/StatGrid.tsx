import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { FitText } from '@/components/ui/FitText'
import { cn } from '@/lib/utils'
import { springs } from '@/theme'

export interface StatGridItem {
  key: string
  label: ReactNode
  value: ReactNode
  /** Optional line under the value (delta chip, unit…). */
  footer?: ReactNode
  /** Optional leading visual (color dot, shape…). */
  leading?: ReactNode
}

export interface StatGridProps {
  items: StatGridItem[]
  columns?: 2 | 3
  /** Makes tiles selectable (e.g. the metric shown in a chart). */
  selectedKey?: string
  onSelect?: (key: string) => void
  /** Tile background when not selected. */
  tone?: 'container' | 'container-high'
  align?: 'start' | 'center'
  className?: string
}

const OUTER = 24
const INNER = 6

/**
 * M3 Expressive connected grid: tiles 3dp apart, large outer corners and small
 * inner corners (like connected button groups). The selected tile becomes a
 * primary container and rounds all its corners.
 */
export function StatGrid({
  items,
  columns = 3,
  selectedKey,
  onSelect,
  tone = 'container-high',
  align = 'start',
  className,
}: StatGridProps) {
  const rows = Math.ceil(items.length / columns)
  return (
    <div
      className={cn('grid gap-[3px]', columns === 3 ? 'grid-cols-3' : 'grid-cols-2', className)}
    >
      {items.map((item, i) => {
        const r = Math.floor(i / columns)
        const c = i % columns
        const lastCol = c === columns - 1 || i === items.length - 1
        const selected = item.key === selectedKey
        const corner = (outer: boolean) => (selected ? OUTER : outer ? OUTER : INNER)
        const radius = {
          borderTopLeftRadius: corner(r === 0 && c === 0),
          borderTopRightRadius: corner(r === 0 && lastCol),
          borderBottomLeftRadius: corner(r === rows - 1 && c === 0),
          borderBottomRightRadius: corner(r === rows - 1 && lastCol),
        }
        const Comp = onSelect ? motion.button : motion.div
        return (
          <Comp
            key={item.key}
            {...(onSelect ? { type: 'button' as const, onClick: () => onSelect(item.key) } : {})}
            initial={false}
            animate={radius}
            style={radius}
            transition={springs.fastSpatial}
            aria-pressed={onSelect ? selected : undefined}
            className={cn(
              'flex min-w-0 flex-col gap-1 px-3.5 py-3 text-left transition-colors duration-m3-short-4',
              align === 'center' && 'items-center text-center',
              onSelect && 'state-layer',
              selected
                ? 'bg-primary-container text-on-primary-container'
                : tone === 'container'
                  ? 'bg-surface-container text-on-surface'
                  : 'bg-surface-container-high text-on-surface',
            )}
          >
            <span
              className={cn(
                'flex min-w-0 items-center gap-1.5 text-label-medium',
                selected ? 'text-on-primary-container/80' : 'text-on-surface-variant',
              )}
            >
              {item.leading}
              <span className="truncate">{item.label}</span>
            </span>
            <FitText className="text-title-large-emphasized tabular-nums">{item.value}</FitText>
            {item.footer}
          </Comp>
        )
      })}
    </div>
  )
}
