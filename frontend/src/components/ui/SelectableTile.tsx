import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from '@/lib/utils'
import { springs } from '@/theme'

export interface SelectableTileProps {
  selected: boolean
  onClick: () => void
  /** Visual above the label (illustration, icon…). */
  media: ReactNode
  label: ReactNode
  className?: string
}

/**
 * M3 Expressive selectable tile (filter by picture): tonal container that
 * becomes secondary-container and rounder when selected.
 */
export function SelectableTile({ selected, onClick, media, label, className }: SelectableTileProps) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      data-haptic="select"
      initial={false}
      animate={{ borderRadius: selected ? 28 : 16 }}
      whileTap={{ scale: 0.94 }}
      transition={springs.fastSpatial}
      className={cn(
        'state-layer flex w-[84px] shrink-0 flex-col items-center gap-1 p-2 transition-colors duration-m3-short-4',
        selected
          ? 'bg-secondary-container text-on-secondary-container'
          : 'bg-surface-container-high text-on-surface-variant',
        className,
      )}
    >
      {media}
      <span className="max-w-full truncate text-label-medium">{label}</span>
    </motion.button>
  )
}
