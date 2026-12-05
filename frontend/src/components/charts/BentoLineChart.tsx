import { useI18n } from '@/lib/i18n'
import { useId } from 'react'
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { themeColor } from '@/theme/cssColor'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { chartCursor, chartGrid, chartTick, ChartTooltipBox, ChartTooltipRow, chartTooltipProps } from '@/components/charts/chartTheme'

export interface BentoLineDatum {
  label: string
  current: number
  secondary?: number | null
}

interface BentoLineChartProps {
  data: BentoLineDatum[]
  color: string
  primaryLabel: string
  secondaryLabel?: string
  secondaryColor?: string
  secondaryDashed?: boolean
  yScale?: 'zero' | 'tight'
  height?: number
  formatAxis?: (val: number) => string
  formatTooltip?: (val: number) => string
}

/**
 * Domaine serré avec des graduations "rondes" (pas de 1/2/2.5/5 × 10^n),
 * ex. 100 / 110 / 120 / 130 au lieu de 100 / 107 / 114 / 125.
 */
function computeTightTicks(values: number[], targetTicks = 4): number[] | null {
  const finite = values.filter((v) => Number.isFinite(v))
  if (finite.length === 0) return null
  let min = Math.min(...finite)
  let max = Math.max(...finite)
  if (min === max) {
    min -= 5
    max += 5
  }
  const rawStep = (max - min) / targetTicks
  const magnitude = 10 ** Math.floor(Math.log10(rawStep))
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rawStep) ??
    10 * magnitude
  const start = Math.floor(min / step) * step
  const end = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = start; v <= end + step / 2; v += step) {
    ticks.push(Math.round(v * 100) / 100)
  }
  return ticks
}

export function BentoLineChart({
  data,
  color,
  primaryLabel,
  secondaryLabel,
  secondaryColor = themeColor('on-surface-variant', 0.6),
  secondaryDashed = true,
  yScale = 'zero',
  height = 175,
  formatAxis = (v) => `${Math.round(v)}`,
  formatTooltip = (v) => `${v}`,
}: BentoLineChartProps) {
  const { t } = useI18n()
  const secLabel = secondaryLabel ?? t('Période précédente', 'Previous period')
  const gradId = useId().replace(/:/g, '')
  const hasSecondary = data.some(
    (d) => d.secondary !== undefined && d.secondary !== null,
  )
  const tightTicks =
    yScale === 'tight'
      ? computeTightTicks(
          data.flatMap((d) =>
            typeof d.secondary === 'number' ? [d.current, d.secondary] : [d.current],
          ),
        )
      : null

  const lastIndex = data.length - 1

  return (
    <ChartFrame height={height}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={data}
          margin={{ top: 10, right: 10, left: -14, bottom: 0 }}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.38} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid {...chartGrid} />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={chartTick}
            interval="preserveStartEnd"
            minTickGap={26}
            dy={4}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={chartTick}
            tickFormatter={formatAxis}
            domain={
              tightTicks
                ? [tightTicks[0], tightTicks[tightTicks.length - 1]]
                : yScale === 'tight'
                  ? ['dataMin - 5', 'dataMax + 5']
                  : [0, 'auto']
            }
            ticks={tightTicks ?? undefined}
            interval={tightTicks ? 0 : undefined}
          />
          <Tooltip
            {...chartTooltipProps}
            cursor={chartCursor}
            content={({ active, payload, label }) => {
              if (!active || !payload || payload.length === 0) return null
              const primaryItem = payload.find((p) => p.dataKey === 'current')
              const secItem = payload.find((p) => p.dataKey === 'secondary')
              return (
                <ChartTooltipBox title={String(label)}>
                  {primaryItem && typeof primaryItem.value === 'number' && (
                    <ChartTooltipRow
                      color={color}
                      label={primaryLabel}
                      value={formatTooltip(primaryItem.value)}
                    />
                  )}
                  {secItem && typeof secItem.value === 'number' && (
                    <ChartTooltipRow
                      color={secondaryColor}
                      label={secLabel}
                      value={formatTooltip(secItem.value)}
                      muted
                    />
                  )}
                </ChartTooltipBox>
              )
            }}
          />
          {hasSecondary && (
            <Line
              type="monotone"
              dataKey="secondary"
              stroke={secondaryColor}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeDasharray={secondaryDashed ? '1 7' : undefined}
              dot={false}
              activeDot={{ r: 4, fill: secondaryColor, strokeWidth: 0 }}
              connectNulls
              animationDuration={500}
            />
          )}
          <Area
            type="monotone"
            dataKey="current"
            stroke={color}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill={`url(#${gradId})`}
            dot={(props: { cx?: number; cy?: number; index?: number }) =>
              props.index === lastIndex && props.cx != null && props.cy != null ? (
                <circle
                  key="last"
                  cx={props.cx}
                  cy={props.cy}
                  r={6}
                  fill={color}
                  stroke={themeColor('surface-container')}
                  strokeWidth={3}
                />
              ) : (
                <g key={`d${props.index}`} />
              )
            }
            activeDot={{
              r: 8,
              fill: color,
              stroke: themeColor('surface-container'),
              strokeWidth: 3,
            }}
            animationDuration={500}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  )
}
