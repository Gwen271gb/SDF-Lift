import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface DeltaChipProps {
  label: string
  /** up = improvement, down = regression, neutral = no comparison. */
  trend: 'up' | 'down' | 'neutral'
  size?: 'sm' | 'md'
  className?: string
}

/** Small pill showing a change vs the previous period (↑ +12 %). */
export function DeltaChip({ label, trend, size = 'sm', className }: DeltaChipProps) {
  const Icon = trend === 'up' ? ArrowUpRight : trend === 'down' ? ArrowDownRight : Minus
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-0.5 self-start rounded-full tabular-nums',
        size === 'sm' ? 'h-5 px-1.5 text-label-small-emphasized' : 'h-7 px-2.5 text-label-large-emphasized',
        trend === 'up'
          ? 'bg-success-container text-on-success-container'
          : trend === 'down'
            ? 'bg-error-container text-on-error-container'
            : 'bg-surface-container-highest text-on-surface-variant',
        className,
      )}
    >
      <Icon className={cn('shrink-0', size === 'sm' ? 'h-3 w-3' : 'h-4 w-4')} strokeWidth={2.6} />
      <span className="truncate">{label}</span>
    </span>
  )
}
