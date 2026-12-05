import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { cn } from '@/lib/utils'

interface BentoBoxProps {
  children: ReactNode
  span?: 1 | 2
  className?: string
  accentColor?: string
  onClick?: () => void
}

export function BentoBox({
  children,
  span = 1,
  className,
  accentColor,
  onClick,
}: BentoBoxProps) {
  const baseClass = cn(
    'bento-surface relative overflow-hidden rounded-[var(--radius-bento)] p-4',
    span === 2 ? 'col-span-2' : 'col-span-1',
    onClick && 'w-full text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30',
    className,
  )

  const content = (
    <>
      {accentColor && (
        <span
          aria-hidden="true"
          className="absolute top-0 bottom-0 left-0 w-[3.5px]"
          style={{ backgroundColor: accentColor }}
        />
      )}
      {children}
    </>
  )

  if (onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        whileTap={{ scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
        className={baseClass}
      >
        {content}
      </motion.button>
    )
  }

  return <div className={baseClass}>{content}</div>
}
