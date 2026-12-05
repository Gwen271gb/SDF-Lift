import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface SectionHeaderProps {
  title: ReactNode
  subtitle?: ReactNode
  /** Actions on the right (tonal icon buttons…). */
  actions?: ReactNode
  className?: string
}

/** M3 Expressive section header: bold headline, supporting text and trailing actions. */
export function SectionHeader({ title, subtitle, actions, className }: SectionHeaderProps) {
  return (
    <div className={cn('flex items-end justify-between gap-3 px-1', className)}>
      <div className="min-w-0">
        <h2 className="truncate text-headline-small-emphasized text-on-surface">{title}</h2>
        {subtitle && <p className="truncate text-body-medium text-on-surface-variant">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
    </div>
  )
}
