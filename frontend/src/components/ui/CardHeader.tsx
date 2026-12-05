import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface CardHeaderProps {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  className?: string
}

/** Header inside a card (chart cards, stat cards): emphasized title, supporting text, tonal actions. */
export function CardHeader({ title, subtitle, actions, className }: CardHeaderProps) {
  return (
    <div className={cn('flex items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        <h3 className="text-title-large-emphasized text-on-surface">{title}</h3>
        {subtitle && <p className="mt-0.5 text-body-medium text-on-surface-variant">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
    </div>
  )
}
