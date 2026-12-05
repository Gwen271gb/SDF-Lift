import { useMemo, useRef, type ReactNode } from 'react'
import type { TooltipContentProps, TooltipValueType } from 'recharts'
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

/** Shared Recharts `<Tooltip>` props: quick follow of the finger, above the chart. */
export const chartTooltipProps = {
  isAnimationActive: true,
  animationDuration: 180,
  animationEasing: 'ease-out',
  offset: 14,
  wrapperStyle: { zIndex: 20, outline: 'none' },
} as const

/**
 * M3 Expressive chart callout: tonal container with an extra-large corner,
 * the date as an overline, then one block per series (color bar, label,
 * emphasized value). It pops in with a short scale + fade.
 */
export function ChartTooltipBox({ title, children }: { title?: ReactNode; children: ReactNode }) {
  return (
    <div className="chart-callout min-w-[148px] max-w-[208px] rounded-[20px] bg-surface-container-highest px-3.5 pt-2.5 pb-3 text-on-surface shadow-[0_6px_16px_rgb(0_0_0/0.32),0_1px_3px_rgb(0_0_0/0.2)]">
      {title && (
        <p className="mb-2 truncate text-label-medium-emphasized text-on-surface-variant">{title}</p>
      )}
      <div className="space-y-2">{children}</div>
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
    <div className="flex gap-2.5">
      <span
        aria-hidden="true"
        className="w-1 shrink-0 self-stretch rounded-full"
        style={{ backgroundColor: color ?? 'currentColor', opacity: color ? 1 : 0.4 }}
      />
      <div className="min-w-0">
        <p className="text-label-medium leading-4 text-on-surface-variant">{label}</p>
        <p
          className={
            muted
              ? 'text-title-small-emphasized tabular-nums text-on-surface-variant'
              : 'text-title-large-emphasized tabular-nums text-on-surface'
          }
        >
          {value}
        </p>
      </div>
    </div>
  )
}

type TooltipRender = (props: TooltipContentProps<TooltipValueType, string | number>) => ReactNode

/**
 * Stable `content` for a Recharts `<Tooltip>`. Recharts renders a function
 * `content` as a component: an inline arrow is a new component type on every
 * render, so the callout was unmounted and mounted again (replaying its pop-in)
 * each time the chart re-rendered, e.g. every second during a workout.
 */
export function useTooltipContent(render: TooltipRender) {
  const latest = useRef(render)
  latest.current = render
  return useMemo(() => {
    function ChartTooltipContent(props: TooltipContentProps<TooltipValueType, string | number>) {
      return <>{latest.current(props)}</>
    }
    return ChartTooltipContent
  }, [])
}
