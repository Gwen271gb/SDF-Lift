import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { ChevronRight, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface ListRowProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'value'> {
  icon?: LucideIcon
  /** Custom leading visual (image, logo…), shown instead of the icon. */
  leading?: ReactNode
  label: ReactNode
  /** Secondary line under the label. */
  description?: ReactNode
  /** Current value shown on the right, before the chevron. */
  value?: ReactNode
  /** Custom right-hand content (replaces value + chevron). */
  trailing?: ReactNode
  /** Shows the navigation chevron (default `true`). */
  chevron?: boolean
}

/** Tappable row of a grouped list (settings, profile...): icon, label, value and chevron. */
export function ListRow({
  icon: Icon,
  leading,
  label,
  description,
  value,
  trailing,
  chevron = true,
  className,
  type = 'button',
  ...props
}: ListRowProps) {
  return (
    <button
      type={type}
      className={cn(
        'state-layer flex min-h-14 w-full items-center justify-between gap-4 px-4 py-2 text-left',
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 items-center gap-4">
        {leading ?? (Icon && (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
            <Icon className="h-5 w-5" />
          </span>
        ))}
        <div className="min-w-0">
          <p className="text-body-large text-on-surface">{label}</p>
          {description && <p className="text-body-medium text-on-surface-variant">{description}</p>}
        </div>
      </div>
      {trailing ?? (
        <div className="flex shrink-0 items-center gap-1.5">
          {value !== undefined && value !== null && value !== '' && (
            <span className="text-label-large text-on-surface-variant tabular-nums">{value}</span>
          )}
          {chevron && <ChevronRight className="h-5 w-5 text-on-surface-variant" />}
        </div>
      )}
    </button>
  )
}
