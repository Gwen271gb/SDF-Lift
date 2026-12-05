import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export type BadgeTone = 'neutral' | 'primary' | 'tertiary' | 'success' | 'warning' | 'error'

const TONE: Record<BadgeTone, string> = {
  neutral: 'bg-surface-container-highest text-on-surface-variant',
  primary: 'bg-primary-container text-on-primary-container',
  tertiary: 'bg-tertiary-container text-on-tertiary-container',
  success: 'bg-success-container text-on-success-container',
  warning: 'bg-warning-container text-on-warning-container',
  error: 'bg-error-container text-on-error-container',
}

export interface BadgeProps {
  children: ReactNode
  tone?: BadgeTone
  icon?: LucideIcon
  className?: string
}

/** Small M3 label (PR, warm-up, drop set, custom…): tonal container, pill shape. */
export function Badge({ children, tone = 'neutral', icon: Icon, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-label-medium-emphasized whitespace-nowrap',
        TONE[tone],
        className,
      )}
    >
      {Icon && <Icon className="h-3.5 w-3.5" />}
      {children}
    </span>
  )
}
