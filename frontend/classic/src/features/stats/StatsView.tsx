import { useMemo, useState } from 'react'
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  Dumbbell,
  FileBarChart2,
  ListChecks,
  Sparkles,
  SquareArrowOutUpRight,
  Trophy,
} from 'lucide-react'
import { BentoBox } from '@/components/ui/BentoBox'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useOverlayDismiss } from '@/components/ui/useOverlayDismiss'
import { OverviewCard } from '@/features/home/OverviewCard'
import { AllTrainingView } from '@/features/stats/AllTrainingView'
import {
  ExerciseDetailView,
  type ExerciseDetailTab,
} from '@/features/stats/ExerciseDetailView'
import { ExercisePickerView } from '@/features/stats/ExercisePickerView'
import { MostTrainedExercisesView } from '@/features/stats/MostTrainedExercisesView'
import { MuscleGroupsStatsView } from '@/features/stats/MuscleGroupsStatsView'
import { MuscleHeatmapCard } from '@/features/stats/MuscleHeatmapCard'
import { MyGraphsView } from '@/features/stats/MyGraphsView'
import { PrHitsView } from '@/features/stats/PrHitsView'
import {
  MostTrainedExercisesPreviewCard,
  MostTrainedMusclesPreviewCard,
  VolumeTrendPreviewCard,
} from '@/features/stats/StatsSharedCards'
import { TrainingReportView } from '@/features/stats/TrainingReportView'
import { VolumeDetailView } from '@/features/stats/VolumeDetailView'
import {
  computeAllPrHits,
  computeWeeklyAverages,
  computeWorkoutAverages,
  filterLogsByPeriod,
  formatDurationMinutes,
  STATS_PERIOD_LABELS,
} from '@/lib/statsEngine'
import { useI18n } from '@/lib/i18n'
import { formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { StatsPeriod } from '@/types/workout'
import { IconButton } from '@/components/ui/IconButton'

type StatsTab = 'general' | 'my-graphs'
type StatsRoute =
  | { view: 'root' }
  | { view: 'all-training' }
  | { view: 'exercise-picker'; targetTab: ExerciseDetailTab }
  | { view: 'exercise-detail'; exerciseId: string; initialTab: ExerciseDetailTab; returnTo: 'root' | 'picker' | 'most-exercises' | 'pr-hits' }
  | { view: 'muscle-groups' }
  | { view: 'report' }
  | { view: 'volume-detail' }
  | { view: 'most-trained-exercises' }
  | { view: 'pr-hits' }

const PERIOD_ORDER: StatsPeriod[] = ['7d', '28d', '90d', '1y', 'all']
const STATS_PERIOD_LABELS_EN: Record<StatsPeriod, string> = {
  '7d': 'Last 7 days',
  '28d': 'Last 28 days',
  '90d': 'Last 90 days',
  '1y': 'Last year',
  all: 'All time',
}

export function StatsView() {
  const { logs, referenceNow } = useAppData()
  const { t, isEn } = useI18n()
  const periodLabel = (p: StatsPeriod) =>
    isEn ? STATS_PERIOD_LABELS_EN[p] : STATS_PERIOD_LABELS[p]
  const [subTab, setSubTab] = useState<StatsTab>('general')
  const [period, setPeriod] = useState<StatsPeriod>('28d')
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false)
  useOverlayDismiss(periodMenuOpen, () => setPeriodMenuOpen(false))
  const [route, setRoute] = useState<StatsRoute>({ view: 'root' })

  const scopedLogs = useMemo(
    () => filterLogsByPeriod(logs, period, referenceNow).current,
    [logs, period, referenceNow],
  )

  const workoutAvg = useMemo(
    () => computeWorkoutAverages(scopedLogs),
    [scopedLogs],
  )

  const weeklyAvg = useMemo(
    () => computeWeeklyAverages(scopedLogs, period, referenceNow),
    [scopedLogs, period, referenceNow],
  )

  const recentPrHits = useMemo(
    () => computeAllPrHits(logs).filter((h) => !h.isBaseline),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [logs, isEn],
  )

  // Routing vers les pages dédiées
  if (route.view === 'all-training') {
    return (
      <AllTrainingView
        period={period}
        onBack={() => setRoute({ view: 'root' })}
      />
    )
  }

  if (route.view === 'exercise-picker') {
    return (
      <ExercisePickerView
        onBack={() => setRoute({ view: 'root' })}
        onSelectExercise={(exerciseId) =>
          setRoute({
            view: 'exercise-detail',
            exerciseId,
            initialTab: route.targetTab,
            returnTo: 'picker',
          })
        }
      />
    )
  }

  if (route.view === 'exercise-detail') {
    return (
      <ExerciseDetailView
        exerciseId={route.exerciseId}
        initialTab={route.initialTab}
        onBack={() => {
          if (route.returnTo === 'picker') {
            setRoute({ view: 'exercise-picker', targetTab: route.initialTab })
          } else if (route.returnTo === 'most-exercises') {
            setRoute({ view: 'most-trained-exercises' })
          } else if (route.returnTo === 'pr-hits') {
            setRoute({ view: 'pr-hits' })
          } else {
            setRoute({ view: 'root' })
          }
        }}
      />
    )
  }

  if (route.view === 'muscle-groups') {
    return (
      <MuscleGroupsStatsView
        period={period}
        onBack={() => setRoute({ view: 'root' })}
      />
    )
  }

  if (route.view === 'report') {
    return <TrainingReportView onBack={() => setRoute({ view: 'root' })} />
  }

  if (route.view === 'volume-detail') {
    return (
      <VolumeDetailView
        initialPeriod={period}
        onBack={() => setRoute({ view: 'root' })}
      />
    )
  }

  if (route.view === 'most-trained-exercises') {
    return (
      <MostTrainedExercisesView
        period={period}
        onBack={() => setRoute({ view: 'root' })}
        onSelectExercise={(exerciseId) =>
          setRoute({
            view: 'exercise-detail',
            exerciseId,
            initialTab: 'stats',
            returnTo: 'most-exercises',
          })
        }
      />
    )
  }

  if (route.view === 'pr-hits') {
    return (
      <PrHitsView
        onBack={() => setRoute({ view: 'root' })}
        onSelectExercise={(exerciseId) =>
          setRoute({
            view: 'exercise-detail',
            exerciseId,
            initialTab: 'records',
            returnTo: 'pr-hits',
          })
        }
      />
    )
  }

  return (
    <div className="space-y-4">
      <header className="relative flex items-center justify-between pt-1">
        <h1 className="text-[26px] font-bold tracking-tight text-white">
          {t('Statistiques', 'Statistics')}
        </h1>
        <div className="relative">
          <button
            type="button"
            onClick={() => setPeriodMenuOpen((v) => !v)}
            aria-expanded={periodMenuOpen}
            className="bento-surface flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-zinc-200 active:scale-95"
          >
            <span>{periodLabel(period)}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 text-zinc-400 transition-transform ${periodMenuOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {periodMenuOpen && (
            <>
              <div
                onClick={() => setPeriodMenuOpen(false)}
                className="fixed inset-0 z-30"
              />
              <div
                role="dialog"
                aria-modal="true"
                aria-label={t('Période', 'Period')}
                className="bento-surface absolute right-0 z-40 mt-2 w-44 divide-y divide-white/[0.06] overflow-hidden rounded-2xl shadow-2xl"
              >
                {PERIOD_ORDER.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setPeriod(p)
                      setPeriodMenuOpen(false)
                    }}
                    className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition-colors ${
                      p === period
                        ? 'bg-white/[0.08] font-semibold text-white'
                        : 'text-zinc-300 hover:bg-white/[0.04]'
                    }`}
                  >
                    <span>{periodLabel(p)}</span>
                    {p === period && (
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    )}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </header>

      <SegmentedControl
        layoutId="stats-subtab"
        value={subTab}
        onChange={setSubTab}
        options={[
          { value: 'general', label: t('Général', 'General') },
          { value: 'my-graphs', label: t('Mes graphiques', 'My graphs') },
        ]}
      />

      {subTab === 'general' ? (
        <div className="space-y-4">
          {/* Menu principal StrengthLog : lignes épurées sans textes redondants */}
          <BentoBox span={2} className="divide-y divide-white/[0.06] p-0">
            {[
              {
                key: 'records',
                label: t('Records des exercices', 'Exercise records'),
                icon: Trophy,
                onClick: () =>
                  setRoute({ view: 'exercise-picker', targetTab: 'records' }),
              },
              {
                key: 'pr-hits',
                label: 'PR Hits',
                badge: `${recentPrHits.length}`,
                icon: Sparkles,
                onClick: () => setRoute({ view: 'pr-hits' }),
              },
              {
                key: 'all-training',
                label: t('Tout mon historique', 'All training'),
                icon: BarChart3,
                onClick: () => setRoute({ view: 'all-training' }),
              },
              {
                key: 'exercise-stats',
                label: t('Stats par exercice', 'Exercise stats'),
                icon: Dumbbell,
                onClick: () =>
                  setRoute({ view: 'exercise-picker', targetTab: 'stats' }),
              },
              {
                key: 'muscle-groups',
                label: t('Groupes musculaires', 'Muscle groups'),
                icon: ListChecks,
                onClick: () => setRoute({ view: 'muscle-groups' }),
              },
              {
                key: 'report',
                label: t(
                  'Rapports (Mensuel & Annuel)',
                  'Reports (Monthly & Yearly)',
                ),
                icon: FileBarChart2,
                onClick: () => setRoute({ view: 'report' }),
              },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors active:bg-white/[0.03]"
              >
                <div className="flex items-center gap-3">
                  <item.icon className="h-[18px] w-[18px] text-zinc-400" />
                  <span className="text-[14px] font-medium text-white">
                    {item.label}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {item.badge && (
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {item.badge}
                    </span>
                  )}
                  <ChevronRight className="h-4 w-4 text-zinc-600" />
                </div>
              </button>
            ))}
          </BentoBox>

          {/* 1. Aperçu multi-métriques + 6 KPIs */}
          <OverviewCard controlledPeriod={period} showHeader={false} showPin />

          {/* 2. Muscles travaillés (Heatmap Face & Dos) */}
          <MuscleHeatmapCard initialScope="week" showPin />

          {/* 3. Moyenne par séance (grille StrengthLog sans box-in-box) */}
          <section className="space-y-2">
            <h2 className="px-0.5 text-[15px] font-semibold text-white">
              {t('Moyenne par séance', 'Average per workout')}
            </h2>
            <BentoBox span={2} className="p-4">
              <div className="grid grid-cols-3 gap-x-2 gap-y-4 text-center">
                {[
                  {
                    label: t('Exercices', 'Exercises'),
                    value: formatFrenchNumber(workoutAvg.exercisesPerWorkout),
                  },
                  {
                    label: t('Séries', 'Sets'),
                    value: formatFrenchNumber(workoutAvg.setsPerWorkout),
                  },
                  {
                    label: 'Reps',
                    value: formatFrenchNumber(workoutAvg.repsPerWorkout),
                  },
                  {
                    label: t('Charge moy.', 'Avg weight'),
                    value: `${formatFrenchNumber(workoutAvg.avgWeightKg)} kg`,
                  },
                  {
                    label: 'Volume',
                    value: `${formatFrenchNumber(workoutAvg.volumePerWorkoutKg)} kg`,
                  },
                  {
                    label: t('Durée', 'Duration'),
                    value: formatDurationMinutes(
                      workoutAvg.durationPerWorkoutMin,
                    ),
                  },
                ].map((item) => (
                  <div key={item.label}>
                    <p className="text-[11px] text-zinc-500">{item.label}</p>
                    <p className="mt-0.5 text-[15px] font-semibold text-white tabular-nums">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </BentoBox>
          </section>

          {/* 4. Moyenne hebdomadaire */}
          <section className="space-y-2">
            <h2 className="px-0.5 text-[15px] font-semibold text-white">
              {t('Moyenne hebdomadaire', 'Weekly average')}
            </h2>
            <BentoBox span={2} className="p-4">
              <div className="grid grid-cols-3 gap-x-2 gap-y-4 text-center">
                {[
                  {
                    label: t('Séances', 'Workouts'),
                    value: formatFrenchNumber(weeklyAvg.workoutsPerWeek),
                  },
                  {
                    label: t('Séries', 'Sets'),
                    value: formatFrenchNumber(weeklyAvg.setsPerWeek),
                  },
                  {
                    label: 'Reps',
                    value: formatFrenchNumber(weeklyAvg.repsPerWeek),
                  },
                  {
                    label: t('Reps / série', 'Reps / set'),
                    value: formatFrenchNumber(weeklyAvg.repsPerSet),
                  },
                  {
                    label: 'Volume',
                    value: `${formatFrenchNumber(weeklyAvg.volumePerWeekTons)} t`,
                  },
                  {
                    label: t('Durée', 'Duration'),
                    value: formatDurationMinutes(weeklyAvg.durationPerWeekMin),
                  },
                ].map((item) => (
                  <div key={item.label}>
                    <p className="text-[11px] text-zinc-500">{item.label}</p>
                    <p className="mt-0.5 text-[15px] font-semibold text-white tabular-nums">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </BentoBox>
          </section>

          {/* 5. Volume en kg avec dates (Points réels + Tendance) + bouton ↗ */}
          <VolumeTrendPreviewCard
            period={period}
            onExpand={() => setRoute({ view: 'volume-detail' })}
            showPin
          />

          {/* 6. Groupes musculaires les plus entraînés (barres verticales) + bouton ↗ */}
          <MostTrainedMusclesPreviewCard
            logs={scopedLogs}
            period={period}
            onExpand={() => setRoute({ view: 'muscle-groups' })}
            showPin
          />

          {/* 7. Exercices les plus pratiqués + bouton ↗ */}
          <MostTrainedExercisesPreviewCard
            logs={scopedLogs}
            onExpand={() => setRoute({ view: 'most-trained-exercises' })}
            onSelectExercise={(exerciseId) =>
              setRoute({
                view: 'exercise-detail',
                exerciseId,
                initialTab: 'stats',
                returnTo: 'root',
              })
            }
            showPin
          />

          {/* 8. Catégorie PR Hits récents (sans sous-boîtes) */}
          <BentoBox span={2} className="p-0">
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-3.5">
              <div>
                <p className="text-[15px] font-semibold text-white">
                  {t('PR Hits récents', 'Recent PR Hits')}
                </p>
                <p className="text-xs text-zinc-500">
                  {recentPrHits.length} {t('records battus', 'records broken')}
                </p>
              </div>
              <IconButton
                variant="outline"
                size="sm"
                icon={SquareArrowOutUpRight}
                iconClassName="h-3.5 w-3.5"
                label={t('Voir tous les PR Hits', 'View all PR Hits')}
                onClick={() => setRoute({ view: 'pr-hits' })}
              />
            </div>

            {recentPrHits.length === 0 ? (
              <p className="px-4 py-5 text-center text-xs text-zinc-500">
                {t('Aucun record enregistré pour le moment.', 'No records yet.')}
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {recentPrHits.slice(0, 3).map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() =>
                      setRoute({
                        view: 'exercise-detail',
                        exerciseId: hit.exerciseId,
                        initialTab: 'records',
                        returnTo: 'root',
                      })
                    }
                    className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="truncate text-[13px] font-medium text-white">
                        {hit.exerciseName}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {hit.dateLabel}
                      </p>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p className="text-xs font-semibold text-white">
                        {hit.valueLabel}
                      </p>
                      {hit.gainLabel && (
                        <p className="text-[10px] font-medium text-emerald-400">
                          {hit.gainLabel}
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </BentoBox>
        </div>
      ) : (
        <MyGraphsView period={period} />
      )}
    </div>
  )
}
