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
        'flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors active:bg-white/[0.03]',
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 items-center gap-3">
        {leading ?? (Icon && <Icon className="h-[18px] w-[18px] shrink-0 text-zinc-300" />)}
        <div className="min-w-0">
          <p className="text-[14px] font-medium text-white">{label}</p>
          {description && <p className="text-[11px] text-zinc-500">{description}</p>}
        </div>
      </div>
      {trailing ?? (
        <div className="flex shrink-0 items-center gap-1.5">
          {value !== undefined && value !== null && value !== '' && (
            <span className="text-xs text-zinc-500 tabular-nums">{value}</span>
          )}
          {chevron && <ChevronRight className="h-4 w-4 text-zinc-600" />}
        </div>
      )}
    </button>
  )
}
