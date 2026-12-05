import { useI18n } from '@/lib/i18n'
import { chartColors } from '@/theme/dataColors'
import { useMemo } from 'react'
import { BentoBarChart } from '@/components/charts/BentoBarChart'
import { BentoLineChart } from '@/components/charts/BentoLineChart'
import { ChartPinButton } from '@/components/charts/ChartPinButton'
import { BentoBox } from '@/components/ui/BentoBox'
import { getWorkoutColor, WORKOUT_COLORS } from '@/data/workoutColors'
import {
  ColorDistributionCard,
  ConsistencyCalendarCard,
} from '@/features/stats/StatsSharedCards'
import {
  computeRepZones,
  computeWeeklyStackedHistory,
  filterLogsByPeriod,
} from '@/lib/statsEngine'
import { formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { StatsPeriod } from '@/types/workout'
import { PageHeader } from '@/components/ui/PageHeader'

interface AllTrainingViewProps {
  period: StatsPeriod
  onBack: () => void
}

export function AllTrainingView({ period, onBack }: AllTrainingViewProps) {
  const { logs, referenceNow } = useAppData()
  const { t, lang } = useI18n()

  const scoped = useMemo(
    () => filterLogsByPeriod(logs, period, referenceNow).current,
    [logs, period, referenceNow],
  )

  const weeklyHistory = useMemo(
    () => computeWeeklyStackedHistory(logs, 10, referenceNow),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [logs, referenceNow, lang],
  )

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const repZones = useMemo(() => computeRepZones(scoped), [scoped, lang])

  const activeColors = useMemo(
    () =>
      WORKOUT_COLORS.filter((c) =>
        weeklyHistory.some((w) => (w.byColor[c.id] ?? 0) > 0),
      ),
    [weeklyHistory],
  )

  const stackedChartData = useMemo(
    () =>
      weeklyHistory.map((w) => {
        const row: Record<string, string | number> = { label: w.weekLabel }
        for (const c of activeColors) {
          row[c.id] = w.byColor[c.id] ?? 0
        }
        return row
      }),
    [weeklyHistory, activeColors],
  )

  const frequencyData = useMemo(
    () =>
      weeklyHistory.map((w) => ({
        label: w.weekLabel,
        workouts: w.totalWorkouts,
      })),
    [weeklyHistory],
  )

  const densityData = useMemo(
    () =>
      weeklyHistory.map((w) => ({
        label: w.weekLabel,
        current: w.densityKgPerMin,
      })),
    [weeklyHistory],
  )

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('Tout mon historique', 'All my training')}
        subtitle={t('Tendances hebdomadaires, régularité & types de séances', 'Weekly trends, consistency & workout types')}
        onBack={onBack}
        backLabel={t('Retour aux statistiques', 'Back to stats')}
      />

      <BentoBox span={2} className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-body-large font-semibold text-on-surface">
              {t('Volume hebdomadaire par couleur', 'Weekly volume by color')}
            </p>
            <p className="text-body-small text-outline">
              {t('10 dernières semaines (empilé par couleur de workout)', 'Last 10 weeks (stacked by workout color)')}
            </p>
          </div>
          <ChartPinButton
            kind="weekly-volume-colors"
            title={t('Volume hebdomadaire par couleur', 'Weekly volume by color')}
            subtitle={t('Tonnage hebdo découpé par couleur de workout', 'Weekly tonnage split by workout color')}
          />
        </div>

        <BentoBarChart
          data={stackedChartData}
          stacked
          series={activeColors.map((c) => ({
            key: c.id,
            label: getWorkoutColor(c.id).defaultTag,
            color: c.hex,
          }))}
          formatAxis={(v) =>
            v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`
          }
          formatTooltip={(v) => `${formatFrenchNumber(v)} kg`}
        />
      </BentoBox>

      <BentoBox span={2} className="space-y-3 p-4">
        <div>
          <p className="text-body-large font-semibold text-on-surface">
            {t('Fréquence hebdomadaire', 'Weekly frequency')}
          </p>
          <p className="text-body-small text-outline">{t('Nombre de séances par semaine', 'Number of workouts per week')}</p>
        </div>

        <BentoBarChart
          data={frequencyData}
          height={150}
          referenceValue={4}
          series={[{ key: 'workouts', label: t('Séances', 'Workouts'), color: chartColors.primary }]}
          formatTooltip={(v) =>
            lang === 'en'
              ? `${v} workout${v > 1 ? 's' : ''}`
              : `${v} séance${v > 1 ? 's' : ''}`
          }
        />
      </BentoBox>

      <ConsistencyCalendarCard logs={logs} />

      <ColorDistributionCard logs={scoped} />

      <BentoBox span={2} className="space-y-3.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-body-large font-semibold text-on-surface">
              {t('Zones de répétitions', 'Rep zones')}
            </p>
            <p className="text-body-small text-outline">
              {t('Répartition des séries de travail sur la période', 'Working set split over the period')}
            </p>
          </div>
          <ChartPinButton
            kind="rep-zones"
            title={t('Zones de répétitions', 'Rep zones')}
            subtitle={t('Force (1-5), Hypertrophie (6-12), Endurance (13+)', 'Strength (1-5), Hypertrophy (6-12), Endurance (13+)')}
          />
        </div>

        <div className="space-y-2.5">
          {repZones.map((zone) => (
            <div key={zone.id} className="space-y-1">
              <div className="flex items-center justify-between text-body-small">
                <span className="font-medium text-on-surface">
                  {zone.label}{' '}
                  <span className="text-outline">({zone.rangeLabel})</span>
                </span>
                <span className="text-on-surface-variant tabular-nums">
                  {zone.sets} {t('séries', 'sets')} · <strong>{zone.percentage}%</strong>
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-on-surface/[0.06]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${zone.percentage}%`,
                    backgroundColor: zone.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </BentoBox>

      <BentoBox span={2} className="space-y-3 p-4">
        <div>
          <p className="text-body-large font-semibold text-on-surface">
            {t("Densité d'entraînement", 'Training density')}
          </p>
          <p className="text-body-small text-outline">
            {t('Charge moyenne soulevée par minute (kg/min)', 'Average weight lifted per minute (kg/min)')}
          </p>
        </div>

        <BentoLineChart
          data={densityData}
          color={chartColors.secondary}
          primaryLabel={t('Densité', 'Density')}
          height={155}
          formatTooltip={(v) => `${v} kg/min`}
        />
      </BentoBox>
    </div>
  )
}
