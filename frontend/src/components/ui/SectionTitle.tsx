import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface SectionTitleProps {
  children: ReactNode
  /**
   * `group`: title above a grouped list (settings, calculators).
   * `overline`: small uppercase label above a block of content.
   */
  variant?: 'group' | 'overline'
  /** Aligns the text with the content of rounded cards below (default `true`). */
  inset?: boolean
  className?: string
}

/** Heading of a page section. */
export function SectionTitle({
  children,
  variant = 'group',
  inset = true,
  className,
}: SectionTitleProps) {
  return (
    <h2
      className={cn(
        variant === 'group'
          ? 'text-title-small text-primary'
          : 'text-label-medium uppercase tracking-wider text-on-surface-variant',
        inset && 'px-1',
        className,
      )}
    >
      {children}
    </h2>
  )
}
