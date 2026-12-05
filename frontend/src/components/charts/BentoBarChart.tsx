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
import { ChartFrame } from '@/components/charts/ChartFrame'
import { chartGrid, chartTick, ChartTooltipBox, ChartTooltipRow, chartTooltipProps } from '@/components/charts/chartTheme'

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
    <ChartFrame height={height}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
        >
          <CartesianGrid {...chartGrid} />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            interval={angled ? 0 : 'preserveEnd'}
            height={resolvedHeight}
            tick={{
              ...chartTick,
              textAnchor: angled ? 'end' : 'middle',
            }}
            angle={xTickAngle}
            dy={angled ? 4 : 2}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={chartTick}
            tickFormatter={formatAxis}
            allowDecimals={false}
          />
          {typeof referenceValue === 'number' && referenceValue > 0 && (
            <ReferenceLine
              y={referenceValue}
              stroke={themeColor('tertiary')}
              strokeWidth={2}
              strokeDasharray="1 6"
              strokeLinecap="round"
            />
          )}
          <Tooltip
            {...chartTooltipProps}
            cursor={{ fill: themeColor('on-surface', 0.06), radius: 12 } as object}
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
                <ChartTooltipBox title={displayTitle}>
                  {visible.map((item) => (
                    <ChartTooltipRow
                      key={String(item.dataKey)}
                      color={String(item.color)}
                      label={item.name}
                      value={formatTooltip(Number(item.value))}
                    />
                  ))}
                </ChartTooltipBox>
              )
            }}
          />
          {series.map((s) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stackId={stacked ? 'stack' : undefined}
              fill={s.color}
              // Expressive: pill-shaped bars; stacked segments are separated by a
              // 2px gap (stroke in the card color) like connected button groups.
              radius={999}
              stroke={stacked ? themeColor('surface-container') : undefined}
              strokeWidth={stacked ? 2 : 0}
              maxBarSize={28}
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
    </ChartFrame>
  )
}
