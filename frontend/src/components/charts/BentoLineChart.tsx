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
  secondaryColor = themeColor('on-surface', 0.28),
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

  return (
    <div style={{ height }} className="w-full select-none">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={data}
          margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.26} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            stroke={themeColor('on-surface', 0.06)}
            strokeDasharray="4 4"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            axisLine={{ stroke: themeColor('on-surface', 0.12) }}
            tickLine={false}
            tick={{ fill: themeColor('outline'), fontSize: 10 }}
            interval="preserveStartEnd"
            minTickGap={26}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: themeColor('outline'), fontSize: 10 }}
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
            cursor={{ stroke: themeColor('on-surface', 0.18), strokeDasharray: '2 2' }}
            content={({ active, payload, label }) => {
              if (!active || !payload || payload.length === 0) return null
              const primaryItem = payload.find((p) => p.dataKey === 'current')
              const secItem = payload.find((p) => p.dataKey === 'secondary')
              return (
                <div className="bento-glass rounded-2xl px-3 py-2 text-body-small">
                  <p className="mb-1 font-medium text-on-surface-variant">{String(label)}</p>
                  {primaryItem && typeof primaryItem.value === 'number' && (
                    <p className="flex items-center gap-1.5 font-semibold text-on-surface tabular-nums">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      <span>{primaryLabel} :</span>
                      <span>{formatTooltip(primaryItem.value)}</span>
                    </p>
                  )}
                  {secItem && typeof secItem.value === 'number' && (
                    <p className="mt-0.5 flex items-center gap-1.5 text-on-surface-variant tabular-nums">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: secondaryColor }}
                      />
                      <span>{secLabel} :</span>
                      <span>{formatTooltip(secItem.value)}</span>
                    </p>
                  )}
                </div>
              )
            }}
          />
          {hasSecondary && (
            <Line
              type="monotone"
              dataKey="secondary"
              stroke={secondaryColor}
              strokeWidth={1.8}
              strokeDasharray={secondaryDashed ? '4 4' : undefined}
              dot={false}
              activeDot={{ r: 3.5, fill: secondaryColor, strokeWidth: 0 }}
              connectNulls
              animationDuration={400}
            />
          )}
          <Area
            type="monotone"
            dataKey="current"
            stroke={color}
            strokeWidth={2.4}
            fill={`url(#${gradId})`}
            dot={{ r: 2.5, fill: color, strokeWidth: 0 }}
            activeDot={{
              r: 4.5,
              fill: themeColor('on-surface'),
              stroke: color,
              strokeWidth: 2,
            }}
            animationDuration={400}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
