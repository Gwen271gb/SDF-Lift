import { useI18n } from '@/lib/i18n'
import { useMemo, useState } from 'react'
import { AlertCircle, ArrowLeft, ChevronDown } from 'lucide-react'
import { BentoBarChart } from '@/components/charts/BentoBarChart'
import { BentoBox } from '@/components/ui/BentoBox'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { MuscleHeatmapCard } from '@/features/stats/MuscleHeatmapCard'
import {
  computeMuscleBalance,
  computeMuscleGroupsChartSeries,
  filterLogsByPeriod,
  getStatsPeriodLabel,
  type MuscleChartMode,
} from '@/lib/statsEngine'
import { cn, formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { StatsPeriod } from '@/types/workout'

interface MuscleGroupsStatsViewProps {
  period: StatsPeriod
  onBack: () => void
}

export function MuscleGroupsStatsView({
  period,
  onBack,
}: MuscleGroupsStatsViewProps) {
  const { logs, referenceNow } = useAppData()
  const { t, lang } = useI18n()
  const [showAllMuscles, setShowAllMuscles] = useState(false)
  const [chartMode, setChartMode] = useState<MuscleChartMode>('period-weekly')

  const scopedLogs = useMemo(
    () => filterLogsByPeriod(logs, period, referenceNow).current,
    [logs, period, referenceNow],
  )

  const chartSeries = useMemo(
    () =>
      computeMuscleGroupsChartSeries(
        logs,
        scopedLogs,
        period,
        chartMode,
        referenceNow,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [logs, scopedLogs, period, chartMode, referenceNow, lang],
  )

  const balance = useMemo(
    () => computeMuscleBalance(scopedLogs),
    [scopedLogs],
  )
  void lang

  const verticalChartData = useMemo(
    () => chartSeries.items.slice(0, 10),
    [chartSeries.items],
  )

  const unitSuffix =
    chartMode === 'period-total' ? t('séries', 'sets') : t('s./sem', 'sets/wk')

  const underTrained =
    chartMode === 'period-total'
      ? []
      : chartSeries.items.filter((m) => m.effective < 3)

  const pushPullTotal = balance.pushSets + balance.pullSets || 1
  const pushPct = Math.round((balance.pushSets / pushPullTotal) * 100)
  const pullPct = 100 - pushPct

  const legTotal = balance.quadSets + balance.posteriorSets || 1
  const quadPct = Math.round((balance.quadSets / legTotal) * 100)
  const postPct = 100 - quadPct

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={t('Retour aux statistiques', 'Back to stats')}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-[#18181b] text-white active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-[21px] font-bold tracking-tight text-white">
            {t('Groupes musculaires', 'Muscle groups')}
          </h1>
          <p className="text-xs text-zinc-500">
            {getStatsPeriodLabel(period)} · {t('Volume & équilibre', 'Volume & balance')}
          </p>
        </div>
      </header>

      <MuscleHeatmapCard initialScope="week" showPin />

      {/* Colonnes verticales : X = Muscle, Y = Set/week (période, depuis le début ou total) */}
      <BentoBox span={2} className="space-y-3 p-4">
        <div>
          <p className="text-[15px] font-semibold text-white">
            Groupes musculaires (Set/week)
          </p>
          <p className="text-xs text-zinc-500">
            {chartMode === 'since-start-weekly'
              ? t(
                  `Moyenne hebdo depuis le ${chartSeries.earliestLabel ?? 'début'} (${chartSeries.weeksSpan} sem.)`,
                  `Weekly average since ${chartSeries.earliestLabel ?? 'the start'} (${chartSeries.weeksSpan} wk)`,
                )
              : chartMode === 'period-total'
                ? t('Total des séries effectuées sur la période', 'Total sets done over the period')
                : t(
                    `Repère pointillé : 10 s./sem · sur ${chartSeries.weeksSpan} sem.`,
                    `Dotted line: 10 sets/wk · over ${chartSeries.weeksSpan} wk`,
                  )}
          </p>
        </div>

        <SegmentedControl
          layoutId="muscle-groups-chart-mode"
          value={chartMode}
          onChange={setChartMode}
          options={[
            { value: 'period-weekly', label: t('Séries / sem.', 'Sets / wk') },
            { value: 'since-start-weekly', label: t('Moy. depuis début', 'Avg since start') },
            { value: 'period-total', label: 'Total' },
          ]}
        />

        <div className="flex items-center justify-center gap-4 text-[11px] text-zinc-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#dc2626]" />
            {t('Principal', 'Primary')}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#f87171]" />
            {t('Secondaire', 'Secondary')}
          </span>
        </div>

        {verticalChartData.length === 0 ? (
          <p className="py-6 text-center text-xs text-zinc-500">
            {t('Aucune donnée sur cette période.', 'No data in this period.')}
          </p>
        ) : (
          <BentoBarChart
            data={verticalChartData}
            stacked
            height={220}
            xTickAngle={-32}
            xAxisHeight={58}
            referenceValue={chartMode === 'period-total' ? undefined : 10}
            series={[
              { key: 'primary', label: t('Principal', 'Primary'), color: '#dc2626' },
              { key: 'secondary', label: t('Secondaire', 'Secondary'), color: '#f87171' },
            ]}
            formatTooltip={(v) => `${v} ${unitSuffix}`}
          />
        )}

        {chartSeries.items.length > 0 && (
          <div className="divide-y divide-white/[0.06] border-t border-white/[0.06] pt-2">
            {(showAllMuscles
              ? chartSeries.items
              : chartSeries.items.slice(0, 3)
            ).map((item, idx) => (
              <div
                key={item.muscle}
                className="flex items-center justify-between py-2 text-xs tabular-nums"
              >
                <span className="flex items-center gap-2 font-medium text-zinc-200">
                  <span className="w-4 text-zinc-500">{idx + 1}.</span>
                  <span>{item.fullLabel}</span>
                </span>
                <span className="text-zinc-400">
                  <strong className="text-white">{item.effective}</strong>{' '}
                  {unitSuffix} · {formatFrenchNumber(item.tonnageKg)} kg
                </span>
              </div>
            ))}

            {chartSeries.items.length > 3 && (
              <button
                type="button"
                onClick={() => setShowAllMuscles((v) => !v)}
                className="flex w-full items-center justify-center gap-1.5 pt-2.5 text-xs font-medium text-zinc-400 transition-colors hover:text-white"
              >
                <span>
                  {showAllMuscles
                    ? t('Réduire au Top 3', 'Collapse to Top 3')
                    : t(
                        `Déplier tout le tableau (${chartSeries.items.length})`,
                        `Show full table (${chartSeries.items.length})`,
                      )}
                </span>
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 transition-transform',
                    showAllMuscles && 'rotate-180',
                  )}
                />
              </button>
            )}
          </div>
        )}
      </BentoBox>

      {/* Équilibre Antagoniste */}
      <BentoBox span={2} className="space-y-4 p-4">
        <p className="text-[15px] font-semibold text-white">
          {t('Équilibre des chaînes musculaires', 'Muscle chain balance')}
        </p>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-zinc-300">
              {t('Poussée', 'Push')} ({balance.pushSets} {t('s.', 'sets')})
            </span>
            <span className="font-semibold text-white tabular-nums">
              {pushPct}% / {pullPct}%
            </span>
            <span className="text-zinc-300">
              {t('Tirage', 'Pull')} ({balance.pullSets} {t('s.', 'sets')})
            </span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div className="h-full bg-[#fb7185]" style={{ width: `${pushPct}%` }} />
            <div className="h-full bg-[#fb923c]" style={{ width: `${pullPct}%` }} />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-zinc-300">
              Quadriceps ({balance.quadSets} {t('s.', 'sets')})
            </span>
            <span className="font-semibold text-white tabular-nums">
              {quadPct}% / {postPct}%
            </span>
            <span className="text-zinc-300">
              {t('Ischios/Fessiers', 'Hamstrings/Glutes')} ({balance.posteriorSets} {t('s.', 'sets')})
            </span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div className="h-full bg-[#38bdf8]" style={{ width: `${quadPct}%` }} />
            <div className="h-full bg-[#a78bfa]" style={{ width: `${postPct}%` }} />
          </div>
        </div>
      </BentoBox>

      {underTrained.length > 0 && (
        <BentoBox span={2} className="space-y-2.5 p-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-400" />
            <p className="text-[14px] font-semibold text-white">
              {t('Groupes à faible volume (< 3 séries/sem)', 'Low-volume groups (< 3 sets/wk)')}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {underTrained.map((m) => (
              <span
                key={m.muscle}
                className="rounded-full border border-white/[0.08] bg-black/40 px-2.5 py-1 text-xs text-zinc-300"
              >
                {m.fullLabel} ({m.effective} {t('s.', 'sets')})
              </span>
            ))}
          </div>
        </BentoBox>
      )}
    </div>
  )
}
