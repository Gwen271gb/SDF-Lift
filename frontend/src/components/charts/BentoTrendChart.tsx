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

interface BentoTrendChartProps {
  data: VolumeTrendPoint[]
  height?: number
  showLegend?: boolean
  accentColor?: string
}

export function BentoTrendChart({
  data,
  height = 195,
  showLegend = true,
  accentColor = '#60a5fa',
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
              className="h-2.5 w-2.5 rounded-full border-2"
              style={{ borderColor: accentColor }}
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

      <div style={{ height }} className="w-full select-none">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
          >
            <CartesianGrid
              stroke={themeColor('on-surface', 0.06)}
              strokeDasharray="4 4"
            />
            <XAxis
              dataKey="label"
              axisLine={{ stroke: themeColor('on-surface', 0.12) }}
              tickLine={false}
              tick={{ fill: themeColor('outline'), fontSize: 10 }}
              minTickGap={28}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: themeColor('outline'), fontSize: 10 }}
              tickFormatter={(v: number) =>
                v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`
              }
            />
            <Tooltip
              cursor={{
                stroke: themeColor('on-surface', 0.18),
                strokeDasharray: '2 2',
              }}
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null
                const pt = payload[0].payload as VolumeTrendPoint
                return (
                  <div className="bento-glass rounded-2xl px-3 py-2 text-body-small">
                    <p className="font-medium text-on-surface-variant">
                      {pt.fullDateLabel}
                    </p>
                    {pt.workoutTitles.length > 0 && (
                      <p className="mt-0.5 max-w-[190px] truncate text-label-small text-on-surface-variant">
                        {pt.workoutTitles.join(', ')}
                      </p>
                    )}
                    <p className="mt-1 font-semibold text-on-surface tabular-nums">
                      {t('Volume :', 'Volume:')} {formatFrenchNumber(pt.dataPointKg)} kg
                    </p>
                    <p className="text-label-small text-sky-300 tabular-nums">
                      {t('Tendance :', 'Trend:')} {formatFrenchNumber(pt.trendLineKg)} kg
                    </p>
                  </div>
                )
              }}
            />
            {showDataPoints && (
              <Line
                type="linear"
                dataKey="dataPointKg"
                stroke={accentColor}
                strokeOpacity={0.42}
                strokeWidth={1.3}
                dot={{ r: 1.8, fill: accentColor, fillOpacity: 0.65, strokeWidth: 0 }}
                activeDot={{ r: 3.5, fill: themeColor('on-surface'), strokeWidth: 0 }}
              />
            )}
            {showTrendLine && (
              <Line
                type="monotone"
                dataKey="trendLineKg"
                stroke={accentColor}
                strokeWidth={2.8}
                dot={false}
                activeDot={{
                  r: 4.5,
                  fill: themeColor('on-surface'),
                  stroke: accentColor,
                  strokeWidth: 2,
                }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
