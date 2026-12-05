import { useI18n } from '@/lib/i18n'
import { useState } from 'react'
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { VolumeTrendPoint } from '@/lib/statsEngine'
import { cn, formatFrenchNumber } from '@/lib/utils'
import { themeColor } from '@/theme/cssColor'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { chartCursor, chartGrid, chartTick, ChartTooltipBox, ChartTooltipRow, chartTooltipProps } from '@/components/charts/chartTheme'

interface BentoTrendChartProps {
  data: VolumeTrendPoint[]
  height?: number
  showLegend?: boolean
  accentColor?: string
  /** Color of the raw data points (secondary series). */
  pointColor?: string
}

export function BentoTrendChart({
  data,
  height = 195,
  showLegend = true,
  accentColor = themeColor('primary'),
  pointColor = themeColor('tertiary', 0.75),
}: BentoTrendChartProps) {
  const { t } = useI18n()
  const [showDataPoints, setShowDataPoints] = useState(true)
  const [showTrendLine, setShowTrendLine] = useState(true)

  return (
    <div className="space-y-2.5">
      {showLegend && (
        <div className="flex items-center justify-center gap-4 text-label-small">
          <button
            type="button"
            onClick={() => setShowDataPoints((v) => !v)}
            className={cn(
              'flex items-center gap-1.5 transition-opacity',
              showDataPoints ? 'text-on-surface' : 'text-outline-variant line-through',
            )}
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: pointColor }}
            />
            <span>{t('Points réels', 'Data points')}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowTrendLine((v) => !v)}
            className={cn(
              'flex items-center gap-1.5 transition-opacity',
              showTrendLine ? 'text-on-surface' : 'text-outline-variant line-through',
            )}
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
            <span>{t('Courbe de tendance', 'Trend line')}</span>
          </button>
        </div>
      )}

      <ChartFrame height={height}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
          >
            <CartesianGrid {...chartGrid} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={chartTick}
              minTickGap={28}
              dy={4}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={chartTick}
              tickFormatter={(v: number) =>
                v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`
              }
            />
            <Tooltip
            {...chartTooltipProps}
              cursor={chartCursor}
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null
                const pt = payload[0].payload as VolumeTrendPoint
                return (
                  <ChartTooltipBox title={pt.fullDateLabel}>
                    {pt.workoutTitles.length > 0 && (
                      <p className="-mt-1 line-clamp-2 text-body-small text-on-surface-variant">
                        {pt.workoutTitles.join(', ')}
                      </p>
                    )}
                    <ChartTooltipRow
                      color={pointColor}
                      label={t('Volume', 'Volume')}
                      value={`${formatFrenchNumber(pt.dataPointKg)} kg`}
                    />
                    <ChartTooltipRow
                      muted
                      color={accentColor}
                      label={t('Tendance', 'Trend')}
                      value={`${formatFrenchNumber(pt.trendLineKg)} kg`}
                    />
                  </ChartTooltipBox>
                )
              }}
            />
            {showDataPoints && (
              <Line
                type="linear"
                dataKey="dataPointKg"
                stroke={pointColor}
                strokeWidth={2}
                strokeLinejoin="round"
                dot={{ r: 3.5, fill: pointColor, strokeWidth: 0 }}
                activeDot={{ r: 6, fill: pointColor, stroke: themeColor('surface-container'), strokeWidth: 3 }}
              />
            )}
            {showTrendLine && (
              <Line
                type="monotone"
                dataKey="trendLineKg"
                stroke={accentColor}
                strokeWidth={4.5}
                strokeLinecap="round"
                dot={false}
                activeDot={{
                  r: 8,
                  fill: accentColor,
                  stroke: themeColor('surface-container'),
                  strokeWidth: 3,
                }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </ChartFrame>
    </div>
  )
}
