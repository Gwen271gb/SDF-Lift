import type { ButtonHTMLAttributes } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export type IconButtonVariant =
  | 'surface'
  | 'subtle'
  | 'tonal'
  | 'outline'
  | 'ghost'
  | 'plain'
  | 'success'
  | 'danger'
export type IconButtonSize = '2xs' | 'xs' | 'sm' | 'md' | 'lg'

const VARIANT_CLASS: Record<IconButtonVariant, string> = {
  /** Raised round button on a dark surface (back buttons, header actions). */
  surface: 'border border-white/[0.08] bg-[#18181b] text-white active:scale-95',
  /** Low-emphasis tinted button (close buttons in sheets and cards). */
  subtle: 'bg-white/[0.06] text-zinc-400',
  /** Brighter tinted button on dark backgrounds (media-like controls). */
  tonal: 'bg-white/[0.08] text-white active:scale-95',
  /** Outlined dark button inside cards (help, info...). */
  outline: 'border border-white/[0.08] bg-black/40 text-zinc-400 hover:text-white active:scale-95',
  /** No background until pressed (inline steppers, toolbars). */
  ghost: 'text-zinc-300 active:bg-white/10',
  /** Icon only, no background at all (inline actions in rows). */
  plain: 'text-zinc-400 hover:text-white',
  /** Positive action (confirm, validate). */
  success: 'bg-emerald-500/20 text-emerald-400 active:scale-95',
  /** Destructive action (delete). */
  danger: 'bg-rose-500/15 text-rose-400',
}

const SIZE_CLASS: Record<IconButtonSize, string> = {
  '2xs': 'h-6 w-6',
  xs: 'h-7 w-7',
  sm: 'h-8 w-8',
  md: 'h-9 w-9',
  lg: 'h-10 w-10',
}

const ICON_SIZE_CLASS: Record<IconButtonSize, string> = {
  '2xs': 'h-3.5 w-3.5',
  xs: 'h-3.5 w-3.5',
  sm: 'h-4 w-4',
  md: 'h-4 w-4',
  lg: 'h-5 w-5',
}

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> {
  icon: LucideIcon
  /** Accessible name, required since the button has no visible text. */
  label: string
  variant?: IconButtonVariant
  size?: IconButtonSize
  iconClassName?: string
}

/** Round button showing a single icon. */
export function IconButton({
  icon: Icon,
  label,
  variant = 'surface',
  size = 'lg',
  className,
  iconClassName,
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full transition-transform disabled:opacity-40',
        SIZE_CLASS[size],
        VARIANT_CLASS[variant],
        className,
      )}
      {...props}
    >
      <Icon className={cn(ICON_SIZE_CLASS[size], iconClassName)} />
    </button>
  )
}
