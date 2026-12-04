import { useI18n } from '@/lib/i18n'
import { useMemo, useState } from 'react'
import { ArrowLeft, ChevronDown, ChevronRight, Search, X } from 'lucide-react'
import { BentoBarChart } from '@/components/charts/BentoBarChart'
import { ChartPinButton } from '@/components/charts/ChartPinButton'
import { BentoBox } from '@/components/ui/BentoBox'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import {
  getExerciseById,
  matchesExerciseQuery,
} from '@/data/exerciseCatalog'
import {
  computeMostTrainedExercises,
  filterLogsByPeriod,
  getStatsPeriodLabel,
} from '@/lib/statsEngine'
import { cn, formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { StatsPeriod } from '@/types/workout'

type RankMode = 'sessionsCount' | 'setsCount' | 'volumeKg'

interface MostTrainedExercisesViewProps {
  period: StatsPeriod
  onBack: () => void
  onSelectExercise: (exerciseId: string) => void
}

export function MostTrainedExercisesView({
  period,
  onBack,
  onSelectExercise,
}: MostTrainedExercisesViewProps) {
  const { logs, referenceNow } = useAppData()
  const { t, lang } = useI18n()
  const [rankBy, setRankBy] = useState<RankMode>('sessionsCount')
  const [query, setQuery] = useState('')
  const [showAllExercises, setShowAllExercises] = useState(false)

  const scopedLogs = useMemo(
    () => filterLogsByPeriod(logs, period, referenceNow).current,
    [logs, period, referenceNow],
  )

  const items = useMemo(() => {
    const q = query.trim()
    const list = computeMostTrainedExercises(scopedLogs).filter((i) => {
      if (!q) return true
      const def = getExerciseById(i.exerciseId)
      return def
        ? matchesExerciseQuery(def, q)
        : i.name.toLowerCase().includes(q.toLowerCase())
    })
    return [...list].sort((a, b) => b[rankBy] - a[rankBy])
  }, [scopedLogs, query, rankBy])

  const chartData = useMemo(
    () =>
      items.slice(0, 8).map((item) => ({
        exerciseId: item.exerciseId,
        label:
          item.name.length > 10 ? `${item.name.slice(0, 9)}…` : item.name,
        fullLabel: item.name,
        value: item[rankBy],
      })),
    [items, rankBy],
  )

  return (
    <div className="space-y-4">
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
              {t('Exercices les plus pratiqués', 'Most trained exercises')}
            </h1>
            <p className="text-xs text-zinc-500">
              {getStatsPeriodLabel(period)} · {items.length} {t('exercices', 'exercises')}
            </p>
          </div>
        </div>

        <ChartPinButton
          kind="most-trained-exercises"
          title={t('Exercices les plus pratiqués', 'Most trained exercises')}
          subtitle={t('Top exercices par fréquence et tonnage', 'Top exercises by frequency and tonnage')}
        />
      </header>

      <div className="bento-surface flex items-center gap-2 rounded-full px-3.5 py-2.5">
        <Search className="h-4 w-4 text-zinc-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('Filtrer un exercice…', 'Filter an exercise…')}
          className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="text-zinc-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <SegmentedControl
        layoutId="most-trained-rank-by"
        value={rankBy}
        onChange={setRankBy}
        options={[
          { value: 'sessionsCount', label: t('Séances', 'Workouts') },
          { value: 'setsCount', label: t('Séries', 'Sets') },
          { value: 'volumeKg', label: t('Volume (kg)', 'Volume (kg)') },
        ]}
      />

      {/* Graphique vertical : X = Exercice, Y = Fréquence / Séries / Volume */}
      <BentoBox span={2} className="space-y-2 p-4">
        <p className="text-xs text-zinc-400">
          {t('Top 8 (appuie sur une barre pour ouvrir la fiche)', 'Top 8 (tap a bar to open the exercise)')}
        </p>
        {chartData.length === 0 ? (
          <p className="py-8 text-center text-sm text-zinc-500">
            {t('Aucun exercice sur cette période.', 'No exercises in this period.')}
          </p>
        ) : (
          <BentoBarChart
            data={chartData}
            height={220}
            xTickAngle={-30}
            xAxisHeight={60}
            series={[
              {
                key: 'value',
                label:
                  rankBy === 'sessionsCount'
                    ? t('Séances', 'Workouts')
                    : rankBy === 'setsCount'
                      ? t('Séries', 'Sets')
                      : 'Volume',
                color: '#38bdf8',
              },
            ]}
            formatAxis={(v) =>
              rankBy === 'volumeKg' && v >= 1000
                ? `${(v / 1000).toFixed(0)}k`
                : `${Math.round(v)}`
            }
            formatTooltip={(v) =>
              rankBy === 'sessionsCount'
                ? lang === 'en'
                  ? `${v} workout${v > 1 ? 's' : ''}`
                  : `${v} séance${v > 1 ? 's' : ''}`
                : rankBy === 'setsCount'
                  ? `${v} ${t('séries', 'sets')}`
                  : `${formatFrenchNumber(v)} kg`
            }
            onBarClick={(datum) => {
              if (typeof datum.exerciseId === 'string') {
                onSelectExercise(datum.exerciseId)
              }
            }}
          />
        )}
      </BentoBox>

      {/* Top 1, 2, 3 par défaut + bouton pour déplier tout le tableau */}
      {items.length > 0 && (
        <BentoBox span={2} className="divide-y divide-white/[0.06] p-0">
          {(showAllExercises || query.trim().length > 0
            ? items
            : items.slice(0, 3)
          ).map((item, idx) => {
            const valLabel =
              rankBy === 'sessionsCount'
                ? lang === 'en'
                  ? `${item.sessionsCount} workout${item.sessionsCount > 1 ? 's' : ''}`
                  : `${item.sessionsCount} séance${item.sessionsCount > 1 ? 's' : ''}`
                : rankBy === 'setsCount'
                  ? `${item.setsCount} ${t('séries', 'sets')}`
                  : `${formatFrenchNumber(item.volumeKg)} kg`

            return (
              <button
                key={item.exerciseId}
                type="button"
                onClick={() => onSelectExercise(item.exerciseId)}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-xs transition-colors hover:bg-white/[0.02]"
              >
                <span className="flex min-w-0 items-center gap-2 pr-2 font-medium text-white">
                  <span className="w-5 text-zinc-500 tabular-nums">
                    {idx + 1}.
                  </span>
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1 font-semibold text-zinc-300 tabular-nums">
                  {valLabel}
                  <ChevronRight className="h-3.5 w-3.5 text-zinc-500" />
                </span>
              </button>
            )
          })}

          {items.length > 3 && query.trim().length === 0 && (
            <button
              type="button"
              onClick={() => setShowAllExercises((v) => !v)}
              className="flex w-full items-center justify-center gap-1.5 px-4 py-3 text-xs font-medium text-zinc-400 transition-colors hover:text-white"
            >
              <span>
                {showAllExercises
                  ? t('Réduire au Top 3', 'Collapse to Top 3')
                  : t(`Déplier tout le tableau (${items.length})`, `Show full table (${items.length})`)}
              </span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform',
                  showAllExercises && 'rotate-180',
                )}
              />
            </button>
          )}
        </BentoBox>
      )}
    </div>
  )
}
