import { useMemo, useState } from 'react'
import {
  CalendarCheck,
  Dumbbell,
  Layers,
  Repeat,
  Timer,
  Weight,
  type LucideIcon,
} from 'lucide-react'
import { BentoLineChart } from '@/components/charts/BentoLineChart'
import { ChartPinButton } from '@/components/charts/ChartPinButton'
import { Chip } from '@/components/ui/Chip'
import { DeltaChip } from '@/components/ui/DeltaChip'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { StatGrid } from '@/components/ui/StatGrid'
import { chartColors } from '@/theme/dataColors'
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
import { formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { PinnedGraphKind, StatsPeriod } from '@/types/workout'

interface MetricMeta {
  id: OverviewMetricId
  pinKind: PinnedGraphKind
  label: string
  labelEn: string
  icon: LucideIcon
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
    icon: CalendarCheck,
    formatValue: (v) => `${Math.round(v)}`,
    formatAxis: (v) => `${Math.round(v)}`,
  },
  {
    id: 'lifted',
    pinKind: 'overview-lifted',
    label: 'Poids soulevé',
    labelEn: 'Weight lifted',
    icon: Dumbbell,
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
    icon: Repeat,
    formatValue: (v) => formatFrenchNumber(Math.round(v)),
    formatAxis: (v) =>
      v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`,
  },
  {
    id: 'sets',
    pinKind: 'overview-sets',
    label: 'Séries',
    labelEn: 'Sets',
    icon: Layers,
    formatValue: (v) => formatFrenchNumber(Math.round(v)),
    formatAxis: (v) =>
      v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${Math.round(v)}`,
  },
  {
    id: 'heaviest',
    pinKind: 'overview-heaviest',
    label: 'Plus lourd',
    labelEn: 'Heaviest',
    icon: Weight,
    unitSuffix: ' kg',
    formatValue: (v) => `${formatFrenchNumber(v)} kg`,
    formatAxis: (v) => `${Math.round(v)}`,
  },
  {
    id: 'time',
    pinKind: 'overview-time',
    label: 'Temps',
    labelEn: 'Time',
    icon: Timer,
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
  const activePrev = getMetricValue(prevKpis, activeMetric.id)
  const label = (m: MetricMeta) => (isEn ? m.labelEn : m.label)

  /** Short delta for tiles: "+221 %", "Nouveau", "stable". */
  const shortDelta = (cur: number, prev: number) => {
    if (period === 'all') return null
    if (prev <= 0 && cur <= 0) return { label: t('stable', 'flat'), trend: 'neutral' as const }
    if (prev <= 0) return { label: t('Nouveau', 'New'), trend: 'up' as const }
    const pct = Math.round(((cur - prev) / prev) * 100)
    return {
      label: `${pct > 0 ? '+' : ''}${pct} %`,
      trend: pct > 0 ? ('up' as const) : pct < 0 ? ('down' as const) : ('neutral' as const),
    }
  }
  const activeDelta =
    period === 'all' ? null : formatDeltaLabel(activeTotal, activePrev, activeMetric.unitSuffix)
  const chartColor = chartColors.primary

  return (
    <section className="space-y-3">
      {showHeader && (
        <SectionHeader
          title={t('Aperçu', 'Overview')}
          subtitle={t('Compare avec la période précédente', 'Compared with the previous period')}
        />
      )}

      <div className="space-y-4 rounded-[32px] bg-surface-container p-4">
        {!controlledPeriod && (
          <SegmentedControl
            layoutId="overview-period-pill"
            sizing="fit"
            value={period}
            onChange={setInternalPeriod}
            options={isEn ? HOME_PERIOD_OPTIONS_EN : HOME_PERIOD_OPTIONS_FR}
          />
        )}

        <div className="flex items-start justify-between gap-2 px-1">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-label-large text-on-surface-variant">
              <activeMetric.icon className="h-4 w-4" />
              {label(activeMetric)}
            </p>
            <p className="mt-0.5 truncate text-display-small-emphasized text-on-surface tabular-nums">
              {activeMetric.formatValue(activeTotal)}
            </p>
            {activeDelta && (
              <DeltaChip
                size="md"
                className="mt-1"
                label={activeDelta.label}
                trend={activeDelta.neutral ? 'neutral' : activeDelta.positive ? 'up' : 'down'}
              />
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Chip
              selected={curveMode === 'cumulative'}
              onClick={() =>
                setCurveMode((m) => (m === 'cumulative' ? 'per-session' : 'cumulative'))
              }
            >
              {t('Cumulé', 'Cumulative')}
            </Chip>
            {showPin && (
              <ChartPinButton
                kind={activeMetric.pinKind}
                title={label(activeMetric)}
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
          color={chartColor}
          primaryLabel={label(activeMetric)}
          yScale={activeMetric.id === 'heaviest' ? 'tight' : 'zero'}
          height={180}
          formatAxis={activeMetric.formatAxis}
          formatTooltip={activeMetric.formatValue}
        />

        <StatGrid
          columns={2}
          selectedKey={activeMetric.id}
          onSelect={(key) => setActiveMetricId(key as OverviewMetricId)}
          items={METRICS_CONFIG.map((metric) => {
            const delta = shortDelta(
              getMetricValue(curKpis, metric.id),
              getMetricValue(prevKpis, metric.id),
            )
            return {
              key: metric.id,
              leading: <metric.icon className="h-4 w-4 shrink-0" />,
              label: label(metric),
              value: metric.formatValue(getMetricValue(curKpis, metric.id)),
              footer: delta ? <DeltaChip label={delta.label} trend={delta.trend} /> : undefined,
            }
          })}
        />
      </div>
    </section>
  )
}
