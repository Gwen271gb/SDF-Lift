import { useI18n } from '@/lib/i18n'
import { useMemo, useState } from 'react'
import { ArrowLeft, ChevronDown, HelpCircle, X } from 'lucide-react'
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
      <header className="flex items-center justify-between gap-2 pt-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label={t('Retour', 'Back')}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-[#18181b] text-white active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-[20px] font-bold tracking-tight text-white">
              Volume
            </h1>
            <p className="text-xs text-zinc-500">{t('Charge totale soulevée (kg)', 'Total weight lifted (kg)')}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowHelp((v) => !v)}
            aria-label={t('Aide sur le graphique', 'Chart help')}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-black/40 text-zinc-400 hover:text-white"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
          <ChartPinButton
            kind="volume-trend"
            title={t('Volume en kg (tendance datée)', 'Volume in kg (dated trend)')}
            subtitle={t('Points réels et courbe lissée', 'Data points and smoothed curve')}
          />
        </div>
      </header>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={cyclePeriod}
          className="bento-surface flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-zinc-200 active:scale-95"
        >
          <span>{getStatsPeriodLabel(period)}</span>
          <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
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
        <BentoBox span={2} className="space-y-1.5 p-3.5 text-xs text-zinc-400">
          <div className="flex items-center justify-between text-white">
            <span className="font-semibold">{t('Lecture du graphique', 'Reading the chart')}</span>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="text-zinc-500 hover:text-white"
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
          <p className="py-10 text-center text-sm text-zinc-500">
            {t('Aucune donnée sur cette période.', 'No data in this period.')}
          </p>
        ) : (
          <BentoTrendChart data={series} height={245} />
        )}
      </BentoBox>

      <div className="grid grid-cols-3 gap-2.5">
        <BentoBox className="p-3.5">
          <p className="text-[11px] text-zinc-500">{t('Volume total', 'Total volume')}</p>
          <p className="mt-1 text-[16px] font-bold text-white tabular-nums">
            {formatFrenchNumber(summary.total)}{' '}
            <span className="text-[11px] font-normal text-zinc-400">kg</span>
          </p>
        </BentoBox>
        <BentoBox className="p-3.5">
          <p className="text-[11px] text-zinc-500">{t('Moyenne', 'Average')}</p>
          <p className="mt-1 text-[16px] font-bold text-white tabular-nums">
            {formatFrenchNumber(summary.avg)}{' '}
            <span className="text-[11px] font-normal text-zinc-400">kg</span>
          </p>
        </BentoBox>
        <BentoBox className="p-3.5">
          <p className="text-[11px] text-zinc-500">{t('Pic', 'Peak')}</p>
          <p className="mt-1 text-[16px] font-bold text-white tabular-nums">
            {formatFrenchNumber(summary.peak)}{' '}
            <span className="text-[11px] font-normal text-zinc-400">kg</span>
          </p>
        </BentoBox>
      </div>
    </div>
  )
}
