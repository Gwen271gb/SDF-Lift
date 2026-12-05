import { useMemo, useState } from 'react'
import { BentoLineChart } from '@/components/charts/BentoLineChart'
import { ChartPinButton } from '@/components/charts/ChartPinButton'
import { BentoBox } from '@/components/ui/BentoBox'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import {
  computeOverviewSeries,
  filterLogsByPeriod,
  formatDeltaLabel,
  formatDurationMinutes,
  sumPeriodKpis,
  type OverviewCurveMode,
  type OverviewMetricId,
} from '@/lib/statsEngine'
import { useI18n } from '@/lib/i18n'
import { cn, formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { PinnedGraphKind, StatsPeriod } from '@/types/workout'

interface MetricMeta {
  id: OverviewMetricId
  pinKind: PinnedGraphKind
  label: string
  labelEn: string
  color: string
  unitSuffix?: string
  formatValue: (val: number) => string
  formatAxis: (val: number) => string
}

const METRICS_CONFIG: MetricMeta[] = [
  {
    id: 'workouts',
    pinKind: 'overview-workouts',
    label: 'Séances',
    labelEn: 'Workouts',
    color: '#34d399',
    formatValue: (v) => `${Math.round(v)}`,
    formatAxis: (v) => `${Math.round(v)}`,
  },
  {
    id: 'lifted',
    pinKind: 'overview-lifted',
    label: 'Poids soulevé',
    labelEn: 'Weight lifted',
    color: '#ee5f56',
    unitSuffix: ' kg',
    formatValue: (v) => `${formatFrenchNumber(Math.round(v))} kg`,
    formatAxis: (v) =>
      v >= 1000000
        ? `${(v / 1000000).toFixed(1)}M`
        : v >= 1000
          ? `${Math.round(v / 1000)}k`
          : `${Math.round(v)}`,
  },
  {
    id: 'reps',
    pinKind: 'overview-reps',
    label: 'Répétitions',
    labelEn: 'Reps',
    color: '#a78bfa',
    formatValue: (v) => formatFrenchNumber(Math.round(v)),
    formatAxis: (v) =>
      v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`,
  },
  {
    id: 'sets',
    pinKind: 'overview-sets',
    label: 'Séries',
    labelEn: 'Sets',
    color: '#fb923c',
    formatValue: (v) => formatFrenchNumber(Math.round(v)),
    formatAxis: (v) =>
      v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`,
  },
  {
    id: 'heaviest',
    pinKind: 'overview-heaviest',
    label: 'Plus lourd',
    labelEn: 'Heaviest',
    color: '#f43f5e',
    unitSuffix: ' kg',
    formatValue: (v) => `${formatFrenchNumber(v)} kg`,
    formatAxis: (v) => `${Math.round(v)}`,
  },
  {
    id: 'time',
    pinKind: 'overview-time',
    label: 'Temps',
    labelEn: 'Time',
    color: '#38bdf8',
    unitSuffix: 'm',
    formatValue: (v) => formatDurationMinutes(v),
    formatAxis: (v) => `${Math.round(v / 60)}h`,
  },
]

const HOME_PERIOD_OPTIONS_FR: Array<{ value: StatsPeriod; label: string }> = [
  { value: '7d', label: 'Semaine' },
  { value: '28d', label: 'Mois' },
  { value: '1y', label: 'Année' },
  { value: 'all', label: 'Tout' },
]

const HOME_PERIOD_OPTIONS_EN: Array<{ value: StatsPeriod; label: string }> = [
  { value: '7d', label: 'Week' },
  { value: '28d', label: 'Month' },
  { value: '1y', label: 'Year' },
  { value: 'all', label: 'All' },
]

interface OverviewCardProps {
  /** Si fourni, contrôle la période depuis l'extérieur (ex. StatsView) */
  controlledPeriod?: StatsPeriod
  showHeader?: boolean
  showPin?: boolean
}

export function OverviewCard({
  controlledPeriod,
  showHeader = true,
  showPin = false,
}: OverviewCardProps) {
  const { logs, referenceNow } = useAppData()
  const { t, isEn } = useI18n()
  const [internalPeriod, setInternalPeriod] = useState<StatsPeriod>('28d')
  const [activeMetricId, setActiveMetricId] =
    useState<OverviewMetricId>('lifted')
  const [curveMode, setCurveMode] = useState<OverviewCurveMode>('cumulative')

  const period = controlledPeriod ?? internalPeriod

  const activeMetric =
    METRICS_CONFIG.find((m) => m.id === activeMetricId) ?? METRICS_CONFIG[1]

  const { curKpis, prevKpis } = useMemo(() => {
    const { current, previous } = filterLogsByPeriod(
      logs,
      period,
      referenceNow,
    )
    return {
      curKpis: sumPeriodKpis(current),
      prevKpis: sumPeriodKpis(previous),
    }
  }, [logs, period, referenceNow])

  const seriesData = useMemo(() => {
    return computeOverviewSeries(
      logs,
      period,
      activeMetric.id,
      curveMode,
      referenceNow,
    ).map((pt) => ({
      label: pt.label,
      current: pt.current,
      secondary: pt.previous,
    }))
  }, [logs, period, activeMetric.id, curveMode, referenceNow])

  const getMetricValue = (
    kpis: ReturnType<typeof sumPeriodKpis>,
    id: OverviewMetricId,
  ) => {
    switch (id) {
      case 'workouts':
        return kpis.workouts
      case 'lifted':
        return kpis.liftedKg
      case 'reps':
        return kpis.reps
      case 'sets':
        return kpis.sets
      case 'heaviest':
        return kpis.heaviestKg
      case 'time':
        return kpis.durationMinutes
    }
  }

  const activeTotal = getMetricValue(curKpis, activeMetric.id)

  return (
    <section className="space-y-2.5">
      {showHeader && (
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="text-[19px] font-bold tracking-tight text-on-surface">
            {t('Aperçu', 'Overview')}
          </h2>
        </div>
      )}

      <BentoBox span={2} className="space-y-3.5 p-4">
        {!controlledPeriod && (
          <SegmentedControl
            layoutId="overview-period-pill"
            sizing="fit"
            value={period}
            onChange={setInternalPeriod}
            options={isEn ? HOME_PERIOD_OPTIONS_EN : HOME_PERIOD_OPTIONS_FR}
          />
        )}

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span
              className="h-2.5 w-2.5 self-center rounded-full"
              style={{ backgroundColor: activeMetric.color }}
            />
            <span className="text-[14px] font-semibold text-on-surface">
              {isEn ? activeMetric.labelEn : activeMetric.label}
            </span>
            <span className="text-[13px] font-semibold text-on-surface-variant tabular-nums">
              {activeMetric.formatValue(activeTotal)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setCurveMode((m) =>
                  m === 'cumulative' ? 'per-session' : 'cumulative',
                )
              }
              className="rounded-full border border-outline-variant/50 bg-surface-container-lowest/40 px-2.5 py-1 text-[11px] font-medium text-on-surface-variant transition-colors hover:text-on-surface active:scale-95"
            >
              {curveMode === 'cumulative'
                ? t('Cumulé', 'Cumulative')
                : t('Par période', 'Per period')}
            </button>
            {showPin && (
              <ChartPinButton
                kind={activeMetric.pinKind}
                title={`${isEn ? activeMetric.labelEn : activeMetric.label}`}
                subtitle={t(
                  'Courbe comparative vs période précédente',
                  'Comparison vs previous period',
                )}
              />
            )}
          </div>
        </div>

        <BentoLineChart
          data={seriesData}
          color={activeMetric.color}
          primaryLabel={isEn ? activeMetric.labelEn : activeMetric.label}
          yScale={activeMetric.id === 'heaviest' ? 'tight' : 'zero'}
          height={165}
          formatAxis={activeMetric.formatAxis}
          formatTooltip={activeMetric.formatValue}
        />

        <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-outline-variant/50 pt-3">
          {METRICS_CONFIG.map((metric) => {
            const curVal = getMetricValue(curKpis, metric.id)
            const prevVal = getMetricValue(prevKpis, metric.id)
            const delta =
              period === 'all'
                ? { label: isEn ? 'Total' : 'Cumulé', positive: true, neutral: true }
                : formatDeltaLabel(curVal, prevVal, metric.unitSuffix)
            const isActive = metric.id === activeMetric.id

            return (
              <button
                key={metric.id}
                type="button"
                onClick={() => setActiveMetricId(metric.id)}
                className={cn(
                  'flex items-start gap-2 rounded-xl px-2 py-1.5 text-left transition-colors active:scale-[0.98]',
                  isActive ? 'bg-on-surface/[0.07]' : 'hover:bg-on-surface/[0.03]',
                )}
              >
                <span
                  className="mt-1 flex h-2.5 w-2.5 shrink-0 items-center justify-center rounded-full"
                  style={{ backgroundColor: metric.color }}
                >
                  {isActive && (
                    <span className="h-1 w-1 rounded-full bg-surface-container-lowest" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[11px] text-on-surface-variant">
                    {isEn ? metric.labelEn : metric.label}
                  </p>
                  <p className="truncate text-[13px] font-semibold text-on-surface tabular-nums">
                    {metric.formatValue(curVal)}
                  </p>
                  <p
                    className={cn(
                      'text-[10px] tabular-nums',
                      delta.neutral
                        ? 'text-outline'
                        : delta.positive
                          ? 'text-success/90'
                          : 'text-on-surface-variant',
                    )}
                  >
                    {delta.label}
                  </p>
                </div>
              </button>
            )
          })}
        </div>
      </BentoBox>
    </section>
  )
}
