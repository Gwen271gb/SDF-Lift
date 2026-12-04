import { useI18n } from '@/lib/i18n'
import { useMemo, useState } from 'react'
import { Flame, SquareArrowOutUpRight } from 'lucide-react'
import { BentoBarChart } from '@/components/charts/BentoBarChart'
import { BentoTrendChart } from '@/components/charts/BentoTrendChart'
import { ChartPinButton } from '@/components/charts/ChartPinButton'
import { BentoBox } from '@/components/ui/BentoBox'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import {
  computeColorDistribution,
  computeConsistencyGrid,
  computeMostTrainedExercises,
  computeMuscleGroupsChartSeries,
  computeVolumeTrendSeries,
  type MuscleChartMode,
} from '@/lib/statsEngine'
import { formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { LoggedWorkout, StatsPeriod } from '@/types/workout'

export function ConsistencyCalendarCard({
  logs,
  showPin = true,
}: {
  logs: LoggedWorkout[]
  showPin?: boolean
}) {
  const { settings, referenceNow } = useAppData()
  const { t, lang } = useI18n()
  const grid = useMemo(
    () => computeConsistencyGrid(logs, 12, referenceNow),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [logs, referenceNow, settings.weekStartsOn, lang],
  )

  return (
    <BentoBox span={2} className="space-y-3.5 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[15px] font-semibold text-white">
            {t('Régularité (12 semaines)', 'Consistency (12 weeks)')}
          </p>
          <p className="text-xs text-zinc-500">
            {grid.activeDaysCount} {t('jours actifs · points blancs = entraîné', 'active days · white dots = trained')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 rounded-full bg-white/[0.08] px-2.5 py-1 text-xs font-semibold text-white tabular-nums">
            <Flame className="h-3.5 w-3.5 text-zinc-300" />
            {grid.currentStreakWeeks} {t('sem.', 'wk')}
          </span>
          {showPin && (
            <ChartPinButton
              kind="consistency-calendar"
              title={t('Régularité (12 semaines)', 'Consistency (12 weeks)')}
              subtitle={t('Calendrier à points et streak hebdomadaire', 'Dot calendar and weekly streak')}
            />
          )}
        </div>
      </div>

      <div className="grid grid-cols-12 gap-1.5 rounded-2xl bg-black/45 p-3">
        {grid.weeks.map((week) => (
          <div key={week.weekLabel} className="flex flex-col items-center gap-1.5">
            {week.days.map((day) => (
              <span
                key={day.dateKey}
                title={
                  day.workoutTitle
                    ? `${day.dateKey} · ${day.workoutTitle}`
                    : day.dateKey
                }
                className="h-2.5 w-2.5 rounded-full transition-transform"
                style={{
                  backgroundColor: day.colorHex
                    ? '#ffffff'
                    : 'rgba(255,255,255,0.12)',
                  boxShadow: day.colorHex
                    ? '0 0 8px rgba(255,255,255,0.6)'
                    : undefined,
                }}
              />
            ))}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between px-0.5 text-[10px] text-zinc-500">
        <span>{grid.weeks[0]?.weekLabel}</span>
        <span>
          {settings.weekStartsOn === 'sunday'
            ? t('Dim → Sam', 'Sun → Sat')
            : t('Lun → Dim', 'Mon → Sun')}
        </span>
        <span>{grid.weeks[grid.weeks.length - 1]?.weekLabel}</span>
      </div>
    </BentoBox>
  )
}

export function ColorDistributionCard({
  logs,
  showPin = true,
}: {
  logs: LoggedWorkout[]
  showPin?: boolean
}) {
  const { settings } = useAppData()
  const { t, lang } = useI18n()
  const distribution = useMemo(
    () => computeColorDistribution(logs),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [logs, settings.colorTags, lang],
  )

  return (
    <BentoBox span={2} className="space-y-3.5 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[15px] font-semibold text-white">
            {t('Répartition par couleur', 'Color distribution')}
          </p>
          <p className="text-xs text-zinc-500">
            {t('Basé sur la couleur attribuée à tes workouts', 'Based on the color assigned to your workouts')}
          </p>
        </div>
        {showPin && (
          <ChartPinButton
            kind="color-distribution"
            title={t('Répartition par couleur', 'Color distribution')}
            subtitle={t('Proportion des séances et tonnage par couleur', 'Share of workouts and tonnage by color')}
          />
        )}
      </div>

      {distribution.length === 0 ? (
        <p className="py-4 text-center text-xs text-zinc-500">
          {t('Aucune séance sur la période sélectionnée.', 'No workouts in the selected period.')}
        </p>
      ) : (
        <>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06]">
            {distribution.map((item) => (
              <div
                key={item.colorId}
                className="h-full transition-all duration-300"
                style={{
                  width: `${item.percentage}%`,
                  backgroundColor: item.hex,
                }}
              />
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {distribution.map((item) => (
              <div
                key={item.colorId}
                className="flex items-center justify-between rounded-2xl bg-black/35 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.hex }}
                  />
                  <div>
                    <p className="font-medium text-white">{item.tag}</p>
                    <p className="text-[10px] text-zinc-500 tabular-nums">
                      {formatFrenchNumber(item.volumeKg)} kg
                    </p>
                  </div>
                </div>
                <span className="font-semibold text-zinc-200 tabular-nums">
                  {item.workoutsCount} ({item.percentage}%)
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </BentoBox>
  )
}

export function VolumeTrendPreviewCard({
  period,
  onExpand,
  showPin = false,
}: {
  period: StatsPeriod
  onExpand?: () => void
  showPin?: boolean
}) {
  const { logs, referenceNow } = useAppData()
  const { t, lang } = useI18n()
  const series = useMemo(
    () => computeVolumeTrendSeries(logs, period, 'day', referenceNow),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [logs, period, referenceNow, lang],
  )

  return (
    <BentoBox span={2} className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[15px] font-semibold text-white">Volume</p>
          <p className="text-xs text-zinc-500">{t('kg · points réels & tendance', 'kg · data points & trend')}</p>
        </div>
        <div className="flex items-center gap-1.5">
          {showPin && (
            <ChartPinButton
              kind="volume-trend"
              title={t('Volume en kg (tendance datée)', 'Volume in kg (dated trend)')}
              subtitle={t('Points réels et courbe lissée', 'Data points and smoothed curve')}
            />
          )}
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              aria-label={t('Ouvrir la page Volume', 'Open Volume page')}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-black/40 text-zinc-400 transition-colors hover:text-white active:scale-95"
            >
              <SquareArrowOutUpRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {series.length === 0 ? (
        <p className="py-8 text-center text-xs text-zinc-500">
          {t('Aucune donnée sur cette période.', 'No data in this period.')}
        </p>
      ) : (
        <BentoTrendChart data={series} height={175} showLegend={false} />
      )}
    </BentoBox>
  )
}

export function MostTrainedMusclesPreviewCard({
  logs,
  period,
  onExpand,
  showPin = false,
}: {
  logs: LoggedWorkout[]
  period: StatsPeriod
  onExpand?: () => void
  showPin?: boolean
}) {
  const { logs: allLogs, settings, referenceNow } = useAppData()
  const { t, lang } = useI18n()
  const [mode, setMode] = useState<MuscleChartMode>('period-weekly')

  const series = useMemo(
    () =>
      computeMuscleGroupsChartSeries(allLogs, logs, period, mode, referenceNow),
    [
      allLogs,
      logs,
      period,
      mode,
      referenceNow,
      settings.secondaryMuscleWeight,
      lang,
    ],
  )

  const chartData = useMemo(
    () => series.items.slice(0, 7),
    [series.items],
  )

  const unitSuffix = mode === 'period-total' ? t('séries', 'sets') : t('s./sem', 'sets/wk')
  const subtitleText =
    mode === 'since-start-weekly'
      ? t(
          `Set/week · moy. depuis le ${series.earliestLabel ?? 'début'} (${series.weeksSpan} sem.)`,
          `Set/week · avg since ${series.earliestLabel ?? 'the start'} (${series.weeksSpan} wk)`,
        )
      : mode === 'period-total'
        ? t('Séries totales sur la période', 'Total sets over the period')
        : t(
            `Set/week · sur la période (${series.weeksSpan} sem.)`,
            `Set/week · over the period (${series.weeksSpan} wk)`,
          )

  return (
    <BentoBox span={2} className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[15px] font-semibold text-white">
            {t('Groupes musculaires les plus entraînés', 'Most trained muscle groups')}
          </p>
          <p className="text-xs text-zinc-500">{subtitleText}</p>
        </div>
        <div className="flex items-center gap-1.5">
          {showPin && (
            <ChartPinButton
              kind="most-trained-muscles"
              title={t('Groupes musculaires les plus entraînés', 'Most trained muscle groups')}
              subtitle={t('Set/week (période & moyenne depuis le début)', 'Set/week (period & average since start)')}
            />
          )}
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              aria-label={t('Ouvrir la page Groupes musculaires', 'Open Muscle groups page')}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-black/40 text-zinc-400 transition-colors hover:text-white active:scale-95"
            >
              <SquareArrowOutUpRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <SegmentedControl
        layoutId="most-trained-muscles-mode-preview"
        value={mode}
        onChange={setMode}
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

      {chartData.length === 0 ? (
        <p className="py-8 text-center text-xs text-zinc-500">
          {t('Aucune série enregistrée sur cette période.', 'No sets recorded in this period.')}
        </p>
      ) : (
        <BentoBarChart
          data={chartData}
          stacked
          height={200}
          xTickAngle={-28}
          series={[
            { key: 'primary', label: t('Principal', 'Primary'), color: '#dc2626' },
            { key: 'secondary', label: t('Secondaire', 'Secondary'), color: '#f87171' },
          ]}
          formatTooltip={(v) => `${v} ${unitSuffix}`}
        />
      )}
    </BentoBox>
  )
}

export function MostTrainedExercisesPreviewCard({
  logs,
  onExpand,
  onSelectExercise,
  showPin = false,
}: {
  logs: LoggedWorkout[]
  onExpand?: () => void
  onSelectExercise?: (exerciseId: string) => void
  showPin?: boolean
}) {
  const { t, lang } = useI18n()
  const top = useMemo(
    () => computeMostTrainedExercises(logs).slice(0, 6),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [logs, lang],
  )

  const chartData = useMemo(
    () =>
      top.map((item) => ({
        exerciseId: item.exerciseId,
        label:
          item.name.length > 10 ? `${item.name.slice(0, 9)}…` : item.name,
        fullLabel: item.name,
        sessions: item.sessionsCount,
      })),
    [top],
  )

  return (
    <BentoBox span={2} className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[15px] font-semibold text-white">
            {t('Exercices les plus pratiqués', 'Most trained exercises')}
          </p>
          <p className="text-xs text-zinc-500">
            {t('Nombre de séances par exercice', 'Number of workouts per exercise')}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {showPin && (
            <ChartPinButton
              kind="most-trained-exercises"
              title={t('Exercices les plus pratiqués', 'Most trained exercises')}
              subtitle={t('Top exercices par fréquence et tonnage', 'Top exercises by frequency and tonnage')}
            />
          )}
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              aria-label={t('Voir tous les exercices pratiqués', 'View all trained exercises')}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-black/40 text-zinc-400 transition-colors hover:text-white active:scale-95"
            >
              <SquareArrowOutUpRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {chartData.length === 0 ? (
        <p className="py-8 text-center text-xs text-zinc-500">
          {t('Aucun exercice sur cette période.', 'No exercises in this period.')}
        </p>
      ) : (
        <BentoBarChart
          data={chartData}
          height={205}
          xTickAngle={-30}
          xAxisHeight={58}
          series={[{ key: 'sessions', label: t('Séances', 'Workouts'), color: '#38bdf8' }]}
          formatTooltip={(v) =>
            lang === 'en'
              ? `${v} workout${v > 1 ? 's' : ''}`
              : `${v} séance${v > 1 ? 's' : ''}`
          }
          onBarClick={
            onSelectExercise
              ? (datum) => {
                  if (typeof datum.exerciseId === 'string') {
                    onSelectExercise(datum.exerciseId)
                  }
                }
              : undefined
          }
        />
      )}
    </BentoBox>
  )
}
