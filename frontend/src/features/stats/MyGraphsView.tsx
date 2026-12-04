import { useI18n } from '@/lib/i18n'
import { useMemo, useState, type ReactNode } from 'react'
import { Plus, Search, TrendingUp, X } from 'lucide-react'
import { Drawer } from 'vaul'
import { AppDrawerPortal } from '@/components/layout/AppDrawerPortal'
import { BentoBarChart } from '@/components/charts/BentoBarChart'
import { BentoLineChart } from '@/components/charts/BentoLineChart'
import { BentoRepMaxLadder } from '@/components/charts/BentoRepMaxLadder'
import { BentoBox } from '@/components/ui/BentoBox'
import { SortableList } from '@/components/ui/SortableList'
import { getAllExercises, getExerciseById } from '@/data/exerciseCatalog'
import { getWorkoutColor, WORKOUT_COLORS } from '@/data/workoutColors'
import { MuscleHeatmapCard } from '@/features/stats/MuscleHeatmapCard'
import {
  ColorDistributionCard,
  ConsistencyCalendarCard,
  MostTrainedExercisesPreviewCard,
  MostTrainedMusclesPreviewCard,
  VolumeTrendPreviewCard,
} from '@/features/stats/StatsSharedCards'
import {
  computeExerciseStats,
  computeOverviewSeries,
  computeRepZones,
  computeWeeklyStackedHistory,
  filterLogsByPeriod,
  formatDurationMinutes,
  type OverviewMetricId,
} from '@/lib/statsEngine'
import { cn, formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { PinnedGraphConfig, PinnedGraphKind, StatsPeriod } from '@/types/workout'

interface MyGraphsViewProps {
  period: StatsPeriod
}

const GLOBAL_GRAPH_CATALOG: Array<{
  kind: PinnedGraphKind
  title: string
  subtitle: string
  titleEn: string
  subtitleEn: string
}> = [
  {
    kind: 'volume-trend',
    title: 'Volume en kg (tendance datée)',
    subtitle: 'Points réels et courbe lissée',
    titleEn: 'Volume in kg (dated trend)',
    subtitleEn: 'Data points and smoothed curve',
  },
  {
    kind: 'most-trained-muscles',
    title: 'Groupes musculaires les plus entraînés',
    subtitle: 'Séries principales et secondaires / semaine',
    titleEn: 'Most trained muscle groups',
    subtitleEn: 'Primary and secondary sets / week',
  },
  {
    kind: 'most-trained-exercises',
    title: 'Exercices les plus pratiqués',
    subtitle: 'Top exercices par fréquence et tonnage',
    titleEn: 'Most trained exercises',
    subtitleEn: 'Top exercises by frequency and tonnage',
  },
  {
    kind: 'overview-lifted',
    title: 'Poids soulevé (cumulé)',
    subtitle: 'Tonnage cumulé vs période précédente',
    titleEn: 'Weight lifted (cumulative)',
    subtitleEn: 'Cumulative tonnage vs previous period',
  },
  {
    kind: 'overview-workouts',
    title: 'Nombre de séances',
    subtitle: 'Fréquence cumulée vs période précédente',
    titleEn: 'Number of workouts',
    subtitleEn: 'Cumulative frequency vs previous period',
  },
  {
    kind: 'overview-sets',
    title: 'Séries réalisées',
    subtitle: 'Volume de séries vs période précédente',
    titleEn: 'Sets completed',
    subtitleEn: 'Set volume vs previous period',
  },
  {
    kind: 'overview-reps',
    title: 'Répétitions totales',
    subtitle: 'Volume de reps vs période précédente',
    titleEn: 'Total reps',
    subtitleEn: 'Rep volume vs previous period',
  },
  {
    kind: 'overview-heaviest',
    title: 'Charge maximale',
    subtitle: 'Progression du pic de charge',
    titleEn: 'Max weight',
    subtitleEn: 'Peak weight progression',
  },
  {
    kind: 'overview-time',
    title: 'Temps sous tension / salle',
    subtitle: 'Durée cumulée des séances',
    titleEn: 'Time in the gym',
    subtitleEn: 'Cumulative workout duration',
  },
  {
    kind: 'muscle-heatmap',
    title: 'Muscles travaillés (Heatmap)',
    subtitle: 'Schéma anatomique interactif',
    titleEn: 'Muscles worked (Heatmap)',
    subtitleEn: 'Interactive anatomical diagram',
  },
  {
    kind: 'consistency-calendar',
    title: 'Régularité (12 semaines)',
    subtitle: 'Calendrier à points et streak hebdomadaire',
    titleEn: 'Consistency (12 weeks)',
    subtitleEn: 'Dot calendar and weekly streak',
  },
  {
    kind: 'color-distribution',
    title: 'Répartition par couleur',
    subtitle: 'Proportion des séances et tonnage par type',
    titleEn: 'Color distribution',
    subtitleEn: 'Share of workouts and tonnage by type',
  },
  {
    kind: 'weekly-volume-colors',
    title: 'Volume hebdomadaire par couleur',
    subtitle: 'Tonnage hebdo découpé par type de séance',
    titleEn: 'Weekly volume by color',
    subtitleEn: 'Weekly tonnage split by workout type',
  },
  {
    kind: 'rep-zones',
    title: 'Zones de répétitions',
    subtitle: 'Force (1-5), Hypertrophie (6-12), Endurance (13+)',
    titleEn: 'Rep zones',
    subtitleEn: 'Strength (1-5), Hypertrophy (6-12), Endurance (13+)',
  },
]

const OVERVIEW_KIND_TO_METRIC: Partial<
  Record<PinnedGraphKind, { metric: OverviewMetricId; color: string }>
> = {
  'overview-lifted': { metric: 'lifted', color: '#ee5f56' },
  'overview-workouts': { metric: 'workouts', color: '#34d399' },
  'overview-reps': { metric: 'reps', color: '#a78bfa' },
  'overview-sets': { metric: 'sets', color: '#fb923c' },
  'overview-heaviest': { metric: 'heaviest', color: '#f43f5e' },
  'overview-time': { metric: 'time', color: '#38bdf8' },
}

export function MyGraphsView({ period }: MyGraphsViewProps) {
  const {
    logs,
    pinnedGraphs,
    isGraphPinned,
    togglePinGraph,
    reorderPinnedGraphs,
    referenceNow,
  } = useAppData()
  const { t, isEn } = useI18n()

  const exerciseKindSuffix = (kind: string) =>
    kind === 'exercise-1rm'
      ? t('1RM estimé', 'Estimated 1RM')
      : kind === 'exercise-volume'
        ? 'Volume'
        : 'Rep Maxes'

  const localizePin = (raw: PinnedGraphConfig): PinnedGraphConfig => {
    const cat = GLOBAL_GRAPH_CATALOG.find((c) => c.kind === raw.kind)
    if (cat) {
      return {
        ...raw,
        title: isEn ? cat.titleEn : cat.title,
        subtitle: isEn ? cat.subtitleEn : cat.subtitle,
      }
    }
    if (raw.exerciseId) {
      const def = getExerciseById(raw.exerciseId)
      if (def) {
        const suffix = exerciseKindSuffix(raw.kind)
        return {
          ...raw,
          title: `${def.name} · ${suffix}`,
          subtitle: t(
            `Suivi ${suffix.toLowerCase()} sur la durée`,
            `${suffix} tracking over time`,
          ),
        }
      }
    }
    return raw
  }

  const [pickerOpen, setPickerOpen] = useState(false)
  const [exSearch, setExSearch] = useState('')
  const [selectedExKind, setSelectedExKind] = useState<
    'exercise-1rm' | 'exercise-volume' | 'exercise-rep-max'
  >('exercise-1rm')

  const scopedLogs = useMemo(
    () => filterLogsByPeriod(logs, period, referenceNow).current,
    [logs, period, referenceNow],
  )

  const filteredExercises = useMemo(() => {
    const q = exSearch.trim().toLowerCase()
    const usedIds = new Set<string>()
    for (const w of logs) {
      for (const e of w.entries) usedIds.add(e.exerciseId)
    }
    return getAllExercises().filter(
      (ex) => usedIds.has(ex.id) && (!q || ex.name.toLowerCase().includes(q)),
    )
  }, [logs, exSearch])

  const renderPinnedCard = (
    rawItem: PinnedGraphConfig,
    dragHandle: ReactNode,
  ) => {
    const item = localizePin(rawItem)
    const controls = (
      <div className="flex items-center gap-1">
        {dragHandle}
        <button
          type="button"
          onClick={() => togglePinGraph(item)}
          aria-label={t(`Retirer ${item.title}`, `Remove ${item.title}`)}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.07] text-zinc-400 hover:text-white active:scale-90"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    )

    if (item.kind === 'volume-trend') {
      return (
        <div key={item.id} className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-medium text-zinc-400">{item.title}</span>
            {controls}
          </div>
          <VolumeTrendPreviewCard period={period} />
        </div>
      )
    }

    if (item.kind === 'most-trained-muscles') {
      return (
        <div key={item.id} className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-medium text-zinc-400">{item.title}</span>
            {controls}
          </div>
          <MostTrainedMusclesPreviewCard logs={scopedLogs} period={period} />
        </div>
      )
    }

    if (item.kind === 'most-trained-exercises') {
      return (
        <div key={item.id} className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-medium text-zinc-400">{item.title}</span>
            {controls}
          </div>
          <MostTrainedExercisesPreviewCard logs={scopedLogs} />
        </div>
      )
    }

    if (item.kind === 'muscle-heatmap') {
      return (
        <div key={item.id} className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-medium text-zinc-400">{item.title}</span>
            {controls}
          </div>
          <MuscleHeatmapCard initialScope="week" showPin={false} />
        </div>
      )
    }

    if (item.kind === 'consistency-calendar') {
      return (
        <div key={item.id} className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-medium text-zinc-400">{item.title}</span>
            {controls}
          </div>
          <ConsistencyCalendarCard logs={logs} showPin={false} />
        </div>
      )
    }

    if (item.kind === 'color-distribution') {
      return (
        <div key={item.id} className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-medium text-zinc-400">{item.title}</span>
            {controls}
          </div>
          <ColorDistributionCard logs={scopedLogs} showPin={false} />
        </div>
      )
    }

    const overviewCfg = OVERVIEW_KIND_TO_METRIC[item.kind]
    if (overviewCfg) {
      const series = computeOverviewSeries(
        logs,
        period,
        overviewCfg.metric,
        'cumulative',
        referenceNow,
      ).map((p) => ({
        label: p.label,
        current: p.current,
        secondary: p.previous,
      }))

      return (
        <BentoBox key={item.id} span={2} className="space-y-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[15px] font-semibold text-white">{item.title}</p>
              <p className="text-xs text-zinc-500">{item.subtitle}</p>
            </div>
            {controls}
          </div>
          <BentoLineChart
            data={series}
            color={overviewCfg.color}
            primaryLabel={item.title}
            yScale={overviewCfg.metric === 'heaviest' ? 'tight' : 'zero'}
            height={160}
            formatAxis={(v) =>
              overviewCfg.metric === 'time'
                ? `${Math.round(v / 60)}h`
                : v >= 1000
                  ? `${Math.round(v / 1000)}k`
                  : `${Math.round(v)}`
            }
            formatTooltip={(v) =>
              overviewCfg.metric === 'time'
                ? formatDurationMinutes(v)
                : overviewCfg.metric === 'lifted' ||
                    overviewCfg.metric === 'heaviest'
                  ? `${formatFrenchNumber(Math.round(v))} kg`
                  : formatFrenchNumber(Math.round(v))
            }
          />
        </BentoBox>
      )
    }

    if (item.kind === 'weekly-volume-colors') {
      const weekly = computeWeeklyStackedHistory(logs, 8, referenceNow)
      const activeColors = WORKOUT_COLORS.filter((c) =>
        weekly.some((w) => (w.byColor[c.id] ?? 0) > 0),
      )
      const data = weekly.map((w) => {
        const row: Record<string, string | number> = { label: w.weekLabel }
        for (const c of activeColors) row[c.id] = w.byColor[c.id] ?? 0
        return row
      })

      return (
        <BentoBox key={item.id} span={2} className="space-y-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[15px] font-semibold text-white">{item.title}</p>
              <p className="text-xs text-zinc-500">{item.subtitle}</p>
            </div>
            {controls}
          </div>
          <BentoBarChart
            data={data}
            stacked
            height={160}
            series={activeColors.map((c) => ({
              key: c.id,
              label: getWorkoutColor(c.id).defaultTag,
              color: c.hex,
            }))}
            formatAxis={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`)}
            formatTooltip={(v) => `${formatFrenchNumber(v)} kg`}
          />
        </BentoBox>
      )
    }

    if (item.kind === 'rep-zones') {
      const zones = computeRepZones(scopedLogs)
      return (
        <BentoBox key={item.id} span={2} className="space-y-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[15px] font-semibold text-white">{item.title}</p>
              <p className="text-xs text-zinc-500">{item.subtitle}</p>
            </div>
            {controls}
          </div>
          <div className="space-y-2">
            {zones.map((z) => (
              <div key={z.id} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-zinc-200">
                    {z.label} ({z.rangeLabel})
                  </span>
                  <span className="text-zinc-400 tabular-nums">{z.percentage}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${z.percentage}%`, backgroundColor: z.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </BentoBox>
      )
    }

    if (
      item.exerciseId &&
      (item.kind === 'exercise-1rm' ||
        item.kind === 'exercise-volume' ||
        item.kind === 'exercise-rep-max')
    ) {
      const exStats = computeExerciseStats(logs, item.exerciseId, referenceNow)
      return (
        <BentoBox key={item.id} span={2} className="space-y-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[15px] font-semibold text-white">{item.title}</p>
              <p className="text-xs text-zinc-500">{item.subtitle}</p>
            </div>
            {controls}
          </div>

          {item.kind === 'exercise-1rm' && (
            <BentoLineChart
              data={exStats.sessions.map((s) => ({
                label: s.dateLabel,
                current: s.estimated1RM,
              }))}
              color="#ee5f56"
              primaryLabel={t('1RM estimé', 'Estimated 1RM')}
              yScale="tight"
              height={160}
              formatTooltip={(v) => `${v} kg`}
            />
          )}

          {item.kind === 'exercise-volume' && (
            <BentoBarChart
              data={exStats.sessions.map((s) => ({
                label: s.dateLabel,
                vol: s.volumeKg,
              }))}
              height={155}
              series={[{ key: 'vol', label: 'Volume', color: '#fb923c' }]}
              formatAxis={(v) =>
                v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`
              }
              formatTooltip={(v) => `${formatFrenchNumber(v)} kg`}
            />
          )}

          {item.kind === 'exercise-rep-max' && (
            <BentoRepMaxLadder entries={exStats.repMaxLadder} />
          )}
        </BentoBox>
      )
    }

    return null
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        className="bento-surface flex w-full items-center justify-between gap-4 rounded-[var(--radius-bento)] p-4 text-left transition-transform active:scale-[0.985]"
      >
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/[0.08] text-white">
            <TrendingUp className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[15px] font-semibold text-white">
              {t('Épingler un graphique', 'Pin a graph')}
            </p>
            <p className="mt-0.5 text-xs text-zinc-500">
              {t('Métriques globales ou par exercice', 'Global or per-exercise metrics')}
            </p>
          </div>
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-black">
          <Plus className="h-4 w-4" />
        </span>
      </button>

      {pinnedGraphs.length === 0 ? (
        <BentoBox span={2} className="p-6 text-center text-xs text-zinc-500">
          {t(
            "Aucun graphique épinglé. Touche l'étoile ★ sur n'importe quelle carte de statistiques ou appuie ci-dessus.",
            'No pinned graphs. Tap the star ★ on any stats card or tap above.',
          )}
        </BentoBox>
      ) : (
        <SortableList
          items={pinnedGraphs}
          onReorder={reorderPinnedGraphs}
          className="space-y-4"
          renderItem={(g, _idx, dragHandle) => renderPinnedCard(g, dragHandle)}
        />
      )}

      <Drawer.Root open={pickerOpen} onOpenChange={setPickerOpen}>
        <AppDrawerPortal>
          <Drawer.Overlay className="fixed inset-0 z-40 bg-black/80 backdrop-blur-xs" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[min(86dvh,calc(100%-3.25rem))] max-w-md flex-col rounded-t-[30px] border-t border-white/10 bg-[#0d0d10] outline-none">
            <div className="shrink-0 pt-3 pb-2">
              <div className="mx-auto h-1.5 w-11 rounded-full bg-white/20" />
            </div>

            <div className="flex items-center justify-between border-b border-white/[0.06] px-4 pb-3">
              <div>
                <Drawer.Title className="text-[17px] font-bold text-white">
                  {t('Mes graphiques favoris', 'My favorite graphs')}
                </Drawer.Title>
                <Drawer.Description className="text-xs text-zinc-500">
                  {t('Active ou retire les cartes de ton tableau de bord perso', 'Add or remove cards on your personal dashboard')}
                </Drawer.Description>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-zinc-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-4 py-4">
              <section className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {t('Graphiques globaux', 'Global graphs')}
                </p>
                {GLOBAL_GRAPH_CATALOG.map((item) => {
                  const pinned = isGraphPinned(item.kind)
                  return (
                    <button
                      key={item.kind}
                      type="button"
                      onClick={() =>
                        togglePinGraph({
                          kind: item.kind,
                          title: isEn ? item.titleEn : item.title,
                          subtitle: isEn ? item.subtitleEn : item.subtitle,
                        })
                      }
                      className={cn(
                        'flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left',
                        pinned
                          ? 'border-amber-400/35 bg-amber-400/10'
                          : 'border-white/[0.06] bg-black/40',
                      )}
                    >
                      <div>
                        <p className="text-[13px] font-semibold text-white">
                          {isEn ? item.titleEn : item.title}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          {isEn ? item.subtitleEn : item.subtitle}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-1 text-[11px] font-semibold',
                          pinned
                            ? 'bg-amber-300 text-black'
                            : 'bg-white/[0.08] text-zinc-300',
                        )}
                      >
                        {pinned ? t('Épinglé', 'Pinned') : t('Ajouter', 'Add')}
                      </span>
                    </button>
                  )
                })}
              </section>

              <section className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {t('Par exercice', 'By exercise')}
                </p>
                <div className="flex gap-1.5">
                  {[
                    { id: 'exercise-1rm', label: t('1RM Estimé', 'Estimated 1RM') },
                    { id: 'exercise-volume', label: 'Volume' },
                    { id: 'exercise-rep-max', label: 'Rep Maxes' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() =>
                        setSelectedExKind(
                          tab.id as
                            | 'exercise-1rm'
                            | 'exercise-volume'
                            | 'exercise-rep-max',
                        )
                      }
                      className={cn(
                        'rounded-full border px-3 py-1 text-[11px] font-medium',
                        selectedExKind === tab.id
                          ? 'border-white bg-white text-black'
                          : 'border-white/[0.08] bg-black/40 text-zinc-400',
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="bento-surface flex items-center gap-2 rounded-full px-3 py-2">
                  <Search className="h-3.5 w-3.5 text-zinc-400" />
                  <input
                    type="text"
                    value={exSearch}
                    onChange={(e) => setExSearch(e.target.value)}
                    placeholder={t('Filtrer un exercice…', 'Filter an exercise…')}
                    className="w-full bg-transparent text-xs text-white outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  {filteredExercises.map((ex) => {
                    const def = getExerciseById(ex.id)!
                    const pinned = isGraphPinned(selectedExKind, def.id)
                    const labelSuffix = exerciseKindSuffix(selectedExKind)

                    return (
                      <button
                        key={def.id}
                        type="button"
                        onClick={() =>
                          togglePinGraph({
                            kind: selectedExKind,
                            exerciseId: def.id,
                            title: `${def.name} · ${labelSuffix}`,
                            subtitle: t(
                              `Suivi ${labelSuffix.toLowerCase()} sur la durée`,
                              `${labelSuffix} tracking over time`,
                            ),
                          })
                        }
                        className={cn(
                          'flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left',
                          pinned
                            ? 'border-amber-400/35 bg-amber-400/10'
                            : 'border-white/[0.06] bg-black/40',
                        )}
                      >
                        <span className="text-[13px] font-medium text-white">
                          {def.name}
                        </span>
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-1 text-[11px] font-semibold',
                            pinned
                              ? 'bg-amber-300 text-black'
                              : 'bg-white/[0.08] text-zinc-300',
                          )}
                        >
                          {pinned ? t('Épinglé', 'Pinned') : t('Ajouter', 'Add')}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </section>
            </div>
          </Drawer.Content>
        </AppDrawerPortal>
      </Drawer.Root>
    </div>
  )
}
