import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { themeColor } from '@/theme/cssColor'

export interface BarSeriesConfig {
  key: string
  label: string
  color: string
}

interface BentoBarChartProps {
  data: Array<Record<string, string | number>>
  series: BarSeriesConfig[]
  stacked?: boolean
  height?: number
  referenceValue?: number
  xTickAngle?: number
  xAxisHeight?: number
  formatAxis?: (val: number) => string
  formatTooltip?: (val: number) => string
  onBarClick?: (datum: Record<string, string | number>) => void
}

export function BentoBarChart({
  data,
  series,
  stacked = false,
  height = 175,
  referenceValue,
  xTickAngle = 0,
  xAxisHeight,
  formatAxis = (v) => `${Math.round(v)}`,
  formatTooltip = (v) => `${v}`,
  onBarClick,
}: BentoBarChartProps) {
  const angled = xTickAngle !== 0
  const resolvedHeight = xAxisHeight ?? (angled ? 52 : 24)

  return (
    <div style={{ height }} className="w-full select-none">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
        >
          <CartesianGrid
            stroke={themeColor('on-surface', 0.06)}
            strokeDasharray="4 4"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            axisLine={{ stroke: themeColor('on-surface', 0.12) }}
            tickLine={false}
            interval={angled ? 0 : 'preserveEnd'}
            height={resolvedHeight}
            tick={{
              fill: themeColor('on-surface-variant'),
              fontSize: 10,
              textAnchor: angled ? 'end' : 'middle',
            }}
            angle={xTickAngle}
            dy={angled ? 4 : 2}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: themeColor('outline'), fontSize: 10 }}
            tickFormatter={formatAxis}
            allowDecimals={false}
          />
          {typeof referenceValue === 'number' && referenceValue > 0 && (
            <ReferenceLine
              y={referenceValue}
              stroke={themeColor('on-surface', 0.32)}
              strokeDasharray="3 3"
            />
          )}
          <Tooltip
            cursor={{ fill: themeColor('on-surface', 0.04) }}
            content={({ active, payload, label }) => {
              if (!active || !payload || payload.length === 0) return null
              const visible = payload.filter(
                (p) => typeof p.value === 'number' && p.value > 0,
              )
              if (visible.length === 0) return null
              const row = payload[0]?.payload as
                | Record<string, string | number>
                | undefined
              const displayTitle =
                row && typeof row.fullLabel === 'string'
                  ? row.fullLabel
                  : String(label)

              return (
                <div className="bento-glass rounded-2xl px-3 py-2 text-body-small">
                  <p className="mb-1 max-w-[190px] truncate font-medium text-on-surface-variant">
                    {displayTitle}
                  </p>
                  <div className="space-y-0.5">
                    {visible.map((item) => (
                      <p
                        key={String(item.dataKey)}
                        className="flex items-center gap-1.5 font-semibold text-on-surface tabular-nums"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: String(item.color) }}
                        />
                        <span className="text-on-surface-variant">{item.name} :</span>
                        <span>{formatTooltip(Number(item.value))}</span>
                      </p>
                    ))}
                  </div>
                </div>
              )
            }}
          />
          {series.map((s, idx) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stackId={stacked ? 'stack' : undefined}
              fill={s.color}
              radius={
                stacked
                  ? idx === series.length - 1
                    ? [4, 4, 0, 0]
                    : [0, 0, 0, 0]
                  : [6, 6, 0, 0]
              }
              maxBarSize={26}
              animationDuration={400}
              className={onBarClick ? 'cursor-pointer' : undefined}
              onClick={
                onBarClick
                  ? (barDatum) => {
                      const raw = (
                        barDatum as unknown as {
                          payload?: Record<string, string | number>
                        }
                      )?.payload
                      if (raw) onBarClick(raw)
                    }
                  : undefined
              }
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
