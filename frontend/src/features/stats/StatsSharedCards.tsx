import { useI18n } from '@/lib/i18n'
import { CardHeader } from '@/components/ui/CardHeader'
import { useMemo, useState } from 'react'
import { Flame, SquareArrowOutUpRight } from 'lucide-react'
import { RankedBarList } from '@/components/ui/RankedBarList'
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
import { IconButton } from '@/components/ui/IconButton'
import { themeColor } from '@/theme/cssColor'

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
      <CardHeader
        title={t('Régularité (12 semaines)', 'Consistency (12 weeks)')}
        subtitle={<>{grid.activeDaysCount} {t('jours actifs · points blancs = entraîné', 'active days · white dots = trained')}</>}
        actions={
          <>
          <span className="flex items-center gap-1 rounded-full bg-on-surface/[0.08] px-2.5 py-1 text-body-small font-semibold text-on-surface tabular-nums">
            <Flame className="h-3.5 w-3.5 text-on-surface-variant" />
            {grid.currentStreakWeeks} {t('sem.', 'wk')}
          </span>
          {showPin && (
            <ChartPinButton
              kind="consistency-calendar"
              title={t('Régularité (12 semaines)', 'Consistency (12 weeks)')}
              subtitle={t('Calendrier à points et streak hebdomadaire', 'Dot calendar and weekly streak')}
            />
          )}
          </>
        }
      />

      <div className="grid grid-cols-12 gap-1.5 rounded-2xl bg-surface-container-lowest/45 p-3">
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
                    ? themeColor('on-surface')
                    : themeColor('on-surface', 0.12),
                }}
              />
            ))}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between px-0.5 text-[10px] text-outline">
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
      <CardHeader
        title={t('Répartition par couleur', 'Color distribution')}
        subtitle={t('Basé sur la couleur attribuée à tes workouts', 'Based on the color assigned to your workouts')}
        actions={
          showPin && (
            <ChartPinButton
              kind="color-distribution"
              title={t('Répartition par couleur', 'Color distribution')}
              subtitle={t('Proportion des séances et tonnage par couleur', 'Share of workouts and tonnage by color')}
            />
          )
        }
      />

      {distribution.length === 0 ? (
        <p className="py-4 text-center text-body-small text-outline">
          {t('Aucune séance sur la période sélectionnée.', 'No workouts in the selected period.')}
        </p>
      ) : (
        <>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-on-surface/[0.06]">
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
                className="flex items-center justify-between rounded-2xl bg-surface-container-lowest/35 px-3 py-2 text-body-small"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.hex }}
                  />
                  <div>
                    <p className="font-medium text-on-surface">{item.tag}</p>
                    <p className="text-[10px] text-outline tabular-nums">
                      {formatFrenchNumber(item.volumeKg)} kg
                    </p>
                  </div>
                </div>
                <span className="font-semibold text-on-surface tabular-nums">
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
      <CardHeader
        title="Volume"
        subtitle={t('kg · points réels & tendance', 'kg · data points & trend')}
        actions={
          <>
          {showPin && (
            <ChartPinButton
              kind="volume-trend"
              title={t('Volume en kg (tendance datée)', 'Volume in kg (dated trend)')}
              subtitle={t('Points réels et courbe lissée', 'Data points and smoothed curve')}
            />
          )}
          {onExpand && (
            <IconButton
              variant="tonal"
              square
              icon={SquareArrowOutUpRight}
              label={t('Ouvrir la page Volume', 'Open Volume page')}
              onClick={onExpand}
            />
          )}
          </>
        }
      />

      {series.length === 0 ? (
        <p className="py-8 text-center text-body-small text-outline">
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
    () => series.items.slice(0, 6),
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
      <CardHeader
        title={t('Groupes musculaires les plus entraînés', 'Most trained muscle groups')}
        subtitle={subtitleText}
        actions={
          <>
          {showPin && (
            <ChartPinButton
              kind="most-trained-muscles"
              title={t('Groupes musculaires les plus entraînés', 'Most trained muscle groups')}
              subtitle={t('Set/week (période & moyenne depuis le début)', 'Set/week (period & average since start)')}
            />
          )}
          {onExpand && (
            <IconButton
              variant="tonal"
              square
              icon={SquareArrowOutUpRight}
              label={t('Ouvrir la page Groupes musculaires', 'Open Muscle groups page')}
              onClick={onExpand}
            />
          )}
          </>
        }
      />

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

      <div className="flex items-center gap-4 px-1 text-label-large text-on-surface-variant">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-primary" />
          {t('Principal', 'Primary')}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-tertiary" />
          {t('Secondaire', 'Secondary')}
        </span>
      </div>
      {chartData.length === 0 ? (
        <p className="py-8 text-center text-body-small text-outline">
          {t('Aucune série enregistrée sur cette période.', 'No sets recorded in this period.')}
        </p>
      ) : (
        <RankedBarList
          items={chartData.map((item) => ({
            key: item.muscle,
            label: item.fullLabel,
            valueLabel: `${formatFrenchNumber(Math.round((item.primary + item.secondary) * 10) / 10)} ${unitSuffix}`,
            segments: [
              { value: item.primary, className: 'bg-primary', label: t('Principal', 'Primary') },
              { value: item.secondary, className: 'bg-tertiary', label: t('Secondaire', 'Secondary') },
            ],
          }))}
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


  return (
    <BentoBox span={2} className="space-y-3 p-4">
      <CardHeader
        title={t('Exercices les plus pratiqués', 'Most trained exercises')}
        subtitle={t('Nombre de séances par exercice', 'Number of workouts per exercise')}
        actions={
          <>
          {showPin && (
            <ChartPinButton
              kind="most-trained-exercises"
              title={t('Exercices les plus pratiqués', 'Most trained exercises')}
              subtitle={t('Top exercices par fréquence et tonnage', 'Top exercises by frequency and tonnage')}
            />
          )}
          {onExpand && (
            <IconButton
              variant="tonal"
              square
              icon={SquareArrowOutUpRight}
              label={t('Voir tous les exercices pratiqués', 'View all trained exercises')}
              onClick={onExpand}
            />
          )}
          </>
        }
      />

      {top.length === 0 ? (
        <p className="py-8 text-center text-body-small text-outline">
          {t('Aucun exercice sur cette période.', 'No exercises in this period.')}
        </p>
      ) : (
        <RankedBarList
          items={top.map((item) => ({
            key: item.exerciseId,
            label: item.name,
            valueLabel:
              lang === 'en'
                ? `${item.sessionsCount} workout${item.sessionsCount > 1 ? 's' : ''}`
                : `${item.sessionsCount} séance${item.sessionsCount > 1 ? 's' : ''}`,
            segments: [{ value: item.sessionsCount, className: 'bg-primary' }],
          }))}
          onSelect={onSelectExercise}
        />
      )}
    </BentoBox>
  )
}
