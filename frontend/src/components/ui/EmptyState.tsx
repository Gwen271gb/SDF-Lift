import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { MaterialShape, type MaterialShapeName } from '@/components/ui/MaterialShape'
import { cn } from '@/lib/utils'

export interface EmptyStateProps {
  icon: LucideIcon
  shape?: MaterialShapeName
  title: ReactNode
  description?: ReactNode
  /** Buttons (usually one filled or tonal `Button`). */
  actions?: ReactNode
  /** Compact: icon beside the text, for small sections. */
  compact?: boolean
  className?: string
}

/** M3 Expressive empty state: icon on a large shape, title, supporting text, action. */
export function EmptyState({
  icon: Icon,
  shape = 'cookie9',
  title,
  description,
  actions,
  compact = false,
  className,
}: EmptyStateProps) {
  if (compact) {
    return (
      <div className={cn('flex items-center gap-4 rounded-m3-extra-large bg-surface-container p-4', className)}>
        <MaterialShape shape={shape} fill="fill-secondary-container" className="h-12 w-12 text-on-secondary-container">
          <Icon className="h-6 w-6" />
        </MaterialShape>
        <div className="min-w-0 flex-1">
          <p className="text-title-medium text-on-surface">{title}</p>
          {description && <p className="text-body-medium text-on-surface-variant">{description}</p>}
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
    )
  }
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 rounded-m3-extra-large bg-surface-container px-6 py-8 text-center',
        className,
      )}
    >
      <MaterialShape shape={shape} rotate={-12} fill="fill-secondary-container" className="h-20 w-20 text-on-secondary-container">
        <Icon className="h-9 w-9" />
      </MaterialShape>
      <div className="space-y-1">
        <p className="text-title-large-emphasized text-on-surface">{title}</p>
        {description && <p className="text-body-medium text-on-surface-variant">{description}</p>}
      </div>
      {actions && <div className="mt-1 flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  )
}
