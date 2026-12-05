import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Active state of a filter / choice chip. */
  selected?: boolean
  /** `md` for filter bars, `sm` for compact choices inside cards and sheets. */
  size?: 'sm' | 'md'
  /** Color used when selected. */
  tone?: 'default' | 'success'
}

/** Toggleable pill used for filters and single-choice options. */
export function Chip({
  selected = false,
  size = 'md',
  tone = 'default',
  className,
  type = 'button',
  ...props
}: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        'shrink-0 rounded-full border px-3 font-medium transition-colors',
        size === 'md' ? 'py-1.5 text-xs' : 'py-1 text-[11px]',
        !selected && 'border-white/[0.08] bg-[#141416] text-zinc-400 hover:text-white',
        selected && tone === 'default' && 'border-white bg-white text-black',
        selected && tone === 'success' && 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
        className,
      )}
      {...props}
    />
  )
}
