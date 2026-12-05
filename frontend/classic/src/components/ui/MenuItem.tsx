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
        'flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium transition-colors hover:bg-white/[0.04] active:bg-white/[0.04] disabled:opacity-40',
        destructive ? 'text-rose-400' : 'text-white',
        className,
      )}
      {...props}
    >
      {Icon && <Icon className={cn('h-4 w-4 shrink-0', !destructive && 'text-zinc-300', iconClassName)} />}
      {children}
    </button>
  )
}
