import type { ButtonHTMLAttributes } from 'react'
import { Check } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from '@/lib/utils'
import { springs } from '@/theme'

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Active state of a filter / choice chip. */
  selected?: boolean
  /** `md` = M3 chip (32px), `sm` = compact chip inside cards and sheets (28px). */
  size?: 'sm' | 'md'
  /** Color used when selected. */
  tone?: 'default' | 'success'
  /** Shows the M3 check mark when selected (default `true` for filter chips). */
  showCheck?: boolean
}

/** Material 3 filter chip: outlined when off, secondary container + check mark when on. */
export function Chip({
  selected = false,
  size = 'md',
  tone = 'default',
  showCheck = true,
  className,
  type = 'button',
  children,
  ...props
}: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        'state-layer inline-flex shrink-0 items-center gap-1.5 rounded-m3-small border transition-colors duration-m3-short-4 ease-m3-standard',
        size === 'md' ? 'h-8 px-3 text-label-large' : 'h-7 px-2.5 text-label-medium',
        !selected && 'border-outline-variant text-on-surface-variant',
        selected &&
          tone === 'default' &&
          'border-transparent bg-secondary-container text-on-secondary-container',
        selected && tone === 'success' && 'border-transparent bg-success-container text-on-success-container',
        className,
      )}
      {...props}
    >
      <AnimatePresence initial={false}>
        {selected && showCheck && (
          <motion.span
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 'auto', opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={springs.fastSpatial}
            className="-ml-0.5 inline-flex overflow-hidden"
          >
            <Check className={size === 'md' ? 'h-[18px] w-[18px]' : 'h-4 w-4'} />
          </motion.span>
        )}
      </AnimatePresence>
      {children}
    </button>
  )
}
