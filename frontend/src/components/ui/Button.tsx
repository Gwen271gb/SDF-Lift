import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'tonal'
  | 'outline'
  | 'success'
  | 'confirm'
  | 'danger'
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  /** Main call to action: white pill. */
  primary: 'bg-white font-semibold text-black',
  /** Second action next to a primary one. */
  secondary: 'border border-white/15 bg-white/[0.06] font-semibold text-white',
  /** Quiet action inside a card. */
  tonal: 'border border-white/[0.08] bg-black/40 font-medium text-zinc-300',
  /** Cancel / dismiss. */
  outline: 'border border-white/[0.1] font-medium text-zinc-300',
  /** Positive confirmation (e.g. finish a workout). */
  success: 'border border-emerald-500/30 bg-emerald-500/15 font-semibold text-emerald-300',
  /** Strong positive confirmation (solid green). */
  confirm: 'bg-emerald-400 font-bold text-black',
  /** Destructive confirmation. */
  danger: 'bg-rose-500 font-semibold text-white',
}

const SIZE_CLASS: Record<ButtonSize, string> = {
  xs: 'h-7 px-3 text-xs',
  sm: 'h-9 px-3.5 text-xs',
  md: 'h-11 px-4 text-[13px]',
  lg: 'h-12 px-5 text-sm',
  xl: 'h-14 px-6 text-[15px]',
}

const ICON_SIZE_CLASS: Record<ButtonSize, string> = {
  xs: 'h-3.5 w-3.5',
  sm: 'h-3.5 w-3.5',
  md: 'h-4 w-4',
  lg: 'h-4 w-4',
  xl: 'h-5 w-5',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Stretches the button to the width of its container. */
  fullWidth?: boolean
  /** Icon shown before the label. */
  icon?: LucideIcon
  iconClassName?: string
  children?: ReactNode
}

/** Pill-shaped text button. */
export function Button({
  variant = 'primary',
  size = 'lg',
  fullWidth = false,
  icon: Icon,
  iconClassName,
  className,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-full transition-transform active:scale-[0.98] disabled:opacity-40',
        SIZE_CLASS[size],
        VARIANT_CLASS[variant],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {Icon && <Icon className={cn(ICON_SIZE_CLASS[size], iconClassName)} />}
      {children}
    </button>
  )
}
