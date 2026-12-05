import { useI18n } from '@/lib/i18n'
import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts'
import type { ExerciseScatterPoint } from '@/lib/statsEngine'
import { themeColor } from '@/theme/cssColor'
import { chartColors } from '@/theme/dataColors'

interface BentoScatterChartProps {
  points: ExerciseScatterPoint[]
  height?: number
}

export function BentoScatterChart({
  points,
  height = 175,
}: BentoScatterChartProps) {
  const { t } = useI18n()
  const recentPoints = points.filter((p) => p.isRecent)
  const olderPoints = points.filter((p) => !p.isRecent)

  return (
    <div style={{ height }} className="w-full select-none">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid
            stroke={themeColor('on-surface', 0.06)}
            strokeDasharray="4 4"
          />
          <XAxis
            type="number"
            dataKey="reps"
            name={t('Répétitions', 'Reps')}
            unit=" reps"
            allowDecimals={false}
            domain={['dataMin - 1', 'dataMax + 1']}
            axisLine={{ stroke: themeColor('on-surface', 0.12) }}
            tickLine={false}
            tick={{ fill: themeColor('outline'), fontSize: 10 }}
          />
          <YAxis
            type="number"
            dataKey="weightKg"
            name={t('Charge', 'Weight')}
            unit=" kg"
            domain={['dataMin - 5', 'dataMax + 5']}
            axisLine={false}
            tickLine={false}
            tick={{ fill: themeColor('outline'), fontSize: 10 }}
          />
          <ZAxis range={[45, 70]} />
          <Tooltip
            cursor={{ strokeDasharray: '3 3', stroke: themeColor('on-surface', 0.2) }}
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null
              const pt = payload[0].payload as ExerciseScatterPoint
              return (
                <div className="bento-glass rounded-2xl px-3 py-2 text-body-small">
                  <p className="font-semibold text-on-surface tabular-nums">
                    {pt.weightKg} kg × {pt.reps} reps
                  </p>
                  <p className="text-label-small text-on-surface-variant">
                    {pt.dateLabel} · {pt.isRecent ? t('28 derniers jours', 'Last 28 days') : t('Historique', 'History')}
                  </p>
                </div>
              )
            }}
          />
          {olderPoints.length > 0 && (
            <Scatter
              name={t('Historique', 'History')}
              data={olderPoints}
              fill={themeColor('on-surface', 0.28)}
            />
          )}
          <Scatter name={t('28 derniers jours', 'Last 28 days')} data={recentPoints} fill={chartColors.primary} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  )
}
