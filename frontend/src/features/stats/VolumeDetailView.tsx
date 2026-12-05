import { useI18n } from '@/lib/i18n'
import { useMemo, useState } from 'react'
import { ChevronDown, HelpCircle, X } from 'lucide-react'
import { BentoTrendChart } from '@/components/charts/BentoTrendChart'
import { ChartPinButton } from '@/components/charts/ChartPinButton'
import { BentoBox } from '@/components/ui/BentoBox'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import {
  computeVolumeTrendSeries,
  getStatsPeriodLabel,
  type VolumeGranularity,
} from '@/lib/statsEngine'
import { formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { StatsPeriod } from '@/types/workout'
import { IconButton } from '@/components/ui/IconButton'
import { PageHeader } from '@/components/ui/PageHeader'

interface VolumeDetailViewProps {
  initialPeriod: StatsPeriod
  onBack: () => void
}

const PERIOD_ORDER: StatsPeriod[] = ['7d', '28d', '90d', '1y', 'all']

export function VolumeDetailView({
  initialPeriod,
  onBack,
}: VolumeDetailViewProps) {
  const { logs, referenceNow } = useAppData()
  const { t, lang } = useI18n()
  const [period, setPeriod] = useState<StatsPeriod>(initialPeriod)
  const [granularity, setGranularity] = useState<VolumeGranularity>('day')
  const [showHelp, setShowHelp] = useState(false)

  const cyclePeriod = () => {
    const next =
      PERIOD_ORDER[(PERIOD_ORDER.indexOf(period) + 1) % PERIOD_ORDER.length]
    setPeriod(next)
  }

  const series = useMemo(
    () => computeVolumeTrendSeries(logs, period, granularity, referenceNow),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [logs, period, granularity, referenceNow, lang],
  )

  const summary = useMemo(() => {
    if (series.length === 0) {
      return { total: 0, avg: 0, peak: 0, peakLabel: '—' }
    }
    let total = 0
    let peak = 0
    let peakLabel = '—'
    for (const pt of series) {
      total += pt.dataPointKg
      if (pt.dataPointKg > peak) {
        peak = pt.dataPointKg
        peakLabel = pt.fullDateLabel
      }
    }
    return {
      total: Math.round(total),
      avg: Math.round(total / series.length),
      peak: Math.round(peak),
      peakLabel,
    }
  }, [series])

  return (
    <div className="space-y-4">
      {/* Header fidèle à pasted-image-14-18-43 */}
      <PageHeader
        title="Volume"
        subtitle={t('Charge totale soulevée (kg)', 'Total weight lifted (kg)')}
        onBack={onBack}
        actions={
          <>
            <IconButton
              icon={HelpCircle}
              label={t('Aide sur le graphique', 'Chart help')}
              size="sm"
              onClick={() => setShowHelp((v) => !v)}
            />
            <ChartPinButton
              kind="volume-trend"
              title={t('Volume en kg (tendance datée)', 'Volume in kg (dated trend)')}
              subtitle={t('Points réels et courbe lissée', 'Data points and smoothed curve')}
            />
          </>
        }
      />

      <div className="flex justify-end">
        <button
          type="button"
          onClick={cyclePeriod}
          className="bento-surface flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-body-small font-medium text-on-surface active:scale-95"
        >
          <span>{getStatsPeriodLabel(period)}</span>
          <ChevronDown className="h-3.5 w-3.5 text-on-surface-variant" />
        </button>
      </div>

      <SegmentedControl
        layoutId="volume-granularity"
        value={granularity}
        onChange={setGranularity}
        options={[
          { value: 'day', label: t('Jour', 'Day') },
          { value: 'week', label: t('Semaine', 'Week') },
          { value: 'month', label: t('Mois', 'Month') },
          { value: 'year', label: t('Année', 'Year') },
        ]}
      />

      {showHelp && (
        <BentoBox span={2} className="space-y-1.5 p-3.5 text-body-small text-on-surface-variant">
          <div className="flex items-center justify-between text-on-surface">
            <span className="font-semibold">{t('Lecture du graphique', 'Reading the chart')}</span>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="text-outline hover:text-on-surface"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p>
            {t(
              'La ligne fine représente le volume exact de chaque journée / période, et la courbe épaisse lisse les variations (moyenne glissante) pour visualiser ta surcharge progressive réelle.',
              'The thin line shows the exact volume of each day / period, and the thick curve smooths the variations (rolling average) so you can see your true progressive overload.',
            )}
          </p>
        </BentoBox>
      )}

      <BentoBox span={2} className="p-4">
        {series.length === 0 ? (
          <p className="py-10 text-center text-body-medium text-outline">
            {t('Aucune donnée sur cette période.', 'No data in this period.')}
          </p>
        ) : (
          <BentoTrendChart data={series} height={245} />
        )}
      </BentoBox>

      <div className="grid grid-cols-3 gap-2.5">
        <BentoBox className="p-3.5">
          <p className="text-label-small text-outline">{t('Volume total', 'Total volume')}</p>
          <p className="mt-1 text-body-large font-bold text-on-surface tabular-nums">
            {formatFrenchNumber(summary.total)}{' '}
            <span className="text-label-small font-normal text-on-surface-variant">kg</span>
          </p>
        </BentoBox>
        <BentoBox className="p-3.5">
          <p className="text-label-small text-outline">{t('Moyenne', 'Average')}</p>
          <p className="mt-1 text-body-large font-bold text-on-surface tabular-nums">
            {formatFrenchNumber(summary.avg)}{' '}
            <span className="text-label-small font-normal text-on-surface-variant">kg</span>
          </p>
        </BentoBox>
        <BentoBox className="p-3.5">
          <p className="text-label-small text-outline">{t('Pic', 'Peak')}</p>
          <p className="mt-1 text-body-large font-bold text-on-surface tabular-nums">
            {formatFrenchNumber(summary.peak)}{' '}
            <span className="text-label-small font-normal text-on-surface-variant">kg</span>
          </p>
        </BentoBox>
      </div>
    </div>
  )
}
