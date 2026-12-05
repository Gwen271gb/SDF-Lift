import { motion } from 'motion/react'
import { cn } from '@/lib/utils'
import { themeColor } from '@/theme/cssColor'

interface ProgressRingProps {
  value: number
  max: number
  label: string | number
  size?: number
  strokeWidth?: number
  className?: string
}

export function ProgressRing({
  value,
  max,
  label,
  size = 56,
  strokeWidth = 3,
  className,
}: ProgressRingProps) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const ratio = Math.min(1, Math.max(0, max > 0 ? value / max : 0))
  const dashOffset = circumference * (1 - ratio)

  return (
    <div
      className={cn('relative inline-flex items-center justify-center', className)}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={themeColor('on-surface', 0.14)}
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={themeColor('on-surface')}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
        />
      </svg>
      <span className="absolute text-body-large font-medium text-on-surface tabular-nums">
        {label}
      </span>
    </div>
  )
}
