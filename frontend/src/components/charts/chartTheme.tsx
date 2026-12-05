import type { ReactNode } from 'react'
import { themeColor } from '@/theme/cssColor'

/** Shared Material 3 Expressive styling for recharts (axes, grid, tooltip). */
export const chartTick = {
  fill: themeColor('on-surface-variant'),
  fontSize: 11,
  fontWeight: 500,
  fontFamily: 'var(--font-sans)',
} as const

export const chartGrid = {
  stroke: themeColor('outline-variant', 0.35),
  vertical: false,
} as const

export const chartCursor = {
  stroke: themeColor('on-surface-variant', 0.5),
  strokeWidth: 2,
  strokeLinecap: 'round',
} as const

/** M3 rich tooltip: inverse surface, large corners, emphasized value. */
export function ChartTooltipBox({ title, children }: { title?: ReactNode; children: ReactNode }) {
  return (
    <div className="max-w-[220px] rounded-[16px] bg-inverse-surface px-3.5 py-2.5 text-inverse-on-surface shadow-[0_4px_12px_rgb(0_0_0/0.3)]">
      {title && <p className="mb-1 truncate text-label-medium opacity-80">{title}</p>}
      <div className="space-y-0.5 text-body-medium">{children}</div>
    </div>
  )
}

export function ChartTooltipRow({
  color,
  label,
  value,
  muted = false,
}: {
  color?: string
  label: ReactNode
  value: ReactNode
  muted?: boolean
}) {
  return (
    <p className={`flex items-center gap-1.5 tabular-nums ${muted ? 'opacity-75' : ''}`}>
      {color && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />}
      <span className="truncate">{label}</span>
      <span className="ml-auto pl-2 text-title-small-emphasized">{value}</span>
    </p>
  )
}
