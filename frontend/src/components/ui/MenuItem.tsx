import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface MenuItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: LucideIcon
  /** Red styling for destructive actions (delete, remove...). */
  destructive?: boolean
  /** Overrides the icon color (e.g. a green "start" action). */
  iconClassName?: string
  children: ReactNode
}

/** One action row of a contextual menu (icon + label, full width). */
export function MenuItem({
  icon: Icon,
  destructive = false,
  iconClassName,
  className,
  type = 'button',
  children,
  ...props
}: MenuItemProps) {
  return (
    <button
      type={type}
      className={cn(
        'state-layer flex h-12 w-full items-center gap-3 px-3 text-left text-label-large disabled:opacity-[0.38]',
        destructive ? 'text-error' : 'text-on-surface',
        className,
      )}
      {...props}
    >
      {Icon && <Icon className={cn('h-5 w-5 shrink-0', !destructive && 'text-on-surface-variant', iconClassName)} />}
      {children}
    </button>
  )
}
