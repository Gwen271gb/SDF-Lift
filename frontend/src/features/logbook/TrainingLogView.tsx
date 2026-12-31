import { useMemo, useState } from 'react'
import {
  ArrowUpDown,
  BookOpen,
  ChevronDown,
} from 'lucide-react'
import { BentoBox } from '@/components/ui/BentoBox'
import { getExerciseById } from '@/data/exerciseCatalog'
import { getWorkoutColor, WORKOUT_COLORS } from '@/data/workoutColors'
import { WorkoutDetailView } from '@/features/logbook/WorkoutDetailView'
import { computeWorkoutTotals, type WorkoutTotals } from '@/lib/statsEngine'
import { toLocalIso } from '@/lib/clock'
import { useI18n } from '@/lib/i18n'
import { useGrowingLimit } from '@/lib/growingList'
import { formatDate, workoutTimeMs } from '@/lib/logsOrder'
import { cn, formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { LoggedWorkout, WorkoutColorToken } from '@/types/workout'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState } from '@/components/ui/EmptyState'
import { Sheet, SheetHeader } from '@/components/ui/Sheet'
import { SearchField } from '@/components/ui/SearchField'
import { Chip } from '@/components/ui/Chip'
import { Button } from '@/components/ui/Button'
import { WorkoutAvatar } from '@/components/workout/WorkoutAvatar'

interface ColorBreakdownPopup {
  title: string
  rows: Array<{
    colorId: WorkoutColorToken
    hex: string
    label: string
    count: number
  }>
}

type LogSortMode = 'newest' | 'oldest' | 'volume' | 'heaviest' | 'group-color'

const SORT_OPTIONS: Array<{ value: LogSortMode; label: string; labelEn: string }> = [
  { value: 'newest', label: 'Plus récentes', labelEn: 'Newest' },
  { value: 'oldest', label: 'Plus anciennes', labelEn: 'Oldest' },
  { value: 'volume', label: 'Volume (kg)', labelEn: 'Volume (kg)' },
  { value: 'heaviest', label: 'Charge max', labelEn: 'Max weight' },
  { value: 'group-color', label: 'Par couleur', labelEn: 'By color' },
]

interface EnrichedWorkout {
  workout: LoggedWorkout
  totals: WorkoutTotals
  exerciseNames: string[]
  dateLabel: string
  year: number
  monthKey: string
  monthLabel: string
}

interface TrainingLogViewProps {
  onBack: () => void
  onTrainAgain: (workout: LoggedWorkout) => void
  initialSelectedWorkoutId?: string | null
  /** Permet au parent de rouvrir la même fiche après une modification. */
  onSelectedWorkoutChange?: (id: string | null) => void
}

export function TrainingLogView({
  onBack,
  onTrainAgain,
  initialSelectedWorkoutId = null,
  onSelectedWorkoutChange,
}: TrainingLogViewProps) {
  const { logs } = useAppData()
  const { t, locale, lang } = useI18n()
  const [query, setQuery] = useState('')
  const [selectedColors, setSelectedColors] = useState<WorkoutColorToken[]>([])
  const [sortMode, setSortMode] = useState<LogSortMode>('newest')
  const [colorPopup, setColorPopup] = useState<ColorBreakdownPopup | null>(
    null,
  )
  // Ouvre par défaut l'année et le mois de la séance la plus récente
  const latestMonthKey = useMemo(() => {
    const latest = logs.reduce<string | null>(
      (max, l) => (max === null || l.startedAt > max ? l.startedAt : max),
      null,
    )
    return (latest ?? toLocalIso(new Date())).slice(0, 7)
  }, [logs])
  const [openYears, setOpenYears] = useState<Record<number, boolean>>(() => ({
    [Number(latestMonthKey.slice(0, 4))]: true,
  }))
  const [openMonths, setOpenMonths] = useState<Record<string, boolean>>(() => ({
    [latestMonthKey]: true,
  }))
  const [selectedWorkoutId, setSelectedWorkoutIdState] = useState<string | null>(
    initialSelectedWorkoutId,
  )
  const setSelectedWorkoutId = (id: string | null) => {
    setSelectedWorkoutIdState(id)
    onSelectedWorkoutChange?.(id)
  }

  const selectedWorkout = selectedWorkoutId
    ? logs.find((l) => l.id === selectedWorkoutId) ?? null
    : null

  const enrichedLogs = useMemo<EnrichedWorkout[]>(() => {
    return logs.map((w) => {
      const d = new Date(w.startedAt)
      const dateRaw = formatDate(d, locale, {
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
      const monthRaw = formatDate(d, locale, { month: 'long' })
      return {
        workout: w,
        totals: computeWorkoutTotals(w),
        exerciseNames: w.entries.map(
          (e) => getExerciseById(e.exerciseId)?.name ?? e.exerciseId,
        ),
        dateLabel: dateRaw.charAt(0).toUpperCase() + dateRaw.slice(1),
        year: d.getFullYear(),
        monthKey: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        monthLabel: monthRaw.charAt(0).toUpperCase() + monthRaw.slice(1),
      }
    })
  }, [logs, locale, lang])

  const colorCounts = useMemo(() => {
    const map = new Map<WorkoutColorToken, number>()
    for (const item of enrichedLogs) {
      map.set(
        item.workout.colorId,
        (map.get(item.workout.colorId) ?? 0) + 1,
      )
    }
    return WORKOUT_COLORS.filter((c) => (map.get(c.id) ?? 0) > 0).map((c) => ({
      ...c,
      count: map.get(c.id) ?? 0,
    }))
  }, [enrichedLogs])

  const normalizedQuery = query.trim().toLowerCase()
  const hasFilter = selectedColors.length > 0 || normalizedQuery.length > 0

  const filteredLogs = useMemo(() => {
    const list = enrichedLogs.filter((item) => {
      if (
        selectedColors.length > 0 &&
        !selectedColors.includes(item.workout.colorId)
      ) {
        return false
      }
      if (!normalizedQuery) return true
      return (
        item.workout.title.toLowerCase().includes(normalizedQuery) ||
        item.exerciseNames.some((n) =>
          n.toLowerCase().includes(normalizedQuery),
        )
      )
    })

    return [...list].sort((a, b) => {
      const ta = workoutTimeMs(a.workout)
      const tb = workoutTimeMs(b.workout)
      if (sortMode === 'oldest') return ta - tb
      if (sortMode === 'volume') return b.totals.liftedKg - a.totals.liftedKg
      if (sortMode === 'heaviest')
        return b.totals.heaviestKg - a.totals.heaviestKg
      return tb - ta
    })
  }, [enrichedLogs, selectedColors, normalizedQuery, sortMode])

  // Cards are drawn a part at a time: `take` hands out what is left of the budget, in reading order.
  const { limit, sentinel } = useGrowingLimit(filteredLogs, { first: 12, step: 24 })
  const budget = { left: limit, cut: false }
  const take = (items: EnrichedWorkout[]) => {
    const part = items.slice(0, budget.left)
    budget.left -= part.length
    if (part.length < items.length) budget.cut = true
    return part
  }

  const groupedByYear = useMemo(() => {
    const yearMap = new Map<
      number,
      {
        year: number
        workoutsCount: number
        sets: number
        reps: number
        liftedKg: number
        colors: Set<WorkoutColorToken>
        months: Map<
          string,
          {
            id: string
            label: string
            workoutsCount: number
            sets: number
            reps: number
            liftedKg: number
            colors: Set<WorkoutColorToken>
            items: EnrichedWorkout[]
          }
        >
      }
    >()

    for (const item of filteredLogs) {
      let yg = yearMap.get(item.year)
      if (!yg) {
        yg = {
          year: item.year,
          workoutsCount: 0,
          sets: 0,
          reps: 0,
          liftedKg: 0,
          colors: new Set(),
          months: new Map(),
        }
        yearMap.set(item.year, yg)
      }
      yg.workoutsCount += 1
      yg.sets += item.totals.sets
      yg.reps += item.totals.reps
      yg.liftedKg += item.totals.liftedKg
      yg.colors.add(item.workout.colorId)

      let mg = yg.months.get(item.monthKey)
      if (!mg) {
        mg = {
          id: item.monthKey,
          label: item.monthLabel,
          workoutsCount: 0,
          sets: 0,
          reps: 0,
          liftedKg: 0,
          colors: new Set(),
          items: [],
        }
        yg.months.set(item.monthKey, mg)
      }
      mg.workoutsCount += 1
      mg.sets += item.totals.sets
      mg.reps += item.totals.reps
      mg.liftedKg += item.totals.liftedKg
      mg.colors.add(item.workout.colorId)
      mg.items.push(item)
    }

    return Array.from(yearMap.values())
      .sort((a, b) => (sortMode === 'oldest' ? a.year - b.year : b.year - a.year))
      .map((y) => ({
        ...y,
        colorList: Array.from(y.colors),
        months: Array.from(y.months.values())
          .sort((a, b) =>
            sortMode === 'oldest'
              ? a.id.localeCompare(b.id)
              : b.id.localeCompare(a.id),
          )
          .map((m) => ({
            ...m,
            colorList: Array.from(m.colors),
          })),
      }))
  }, [filteredLogs, sortMode])

  const groupedByColor = useMemo(() => {
    if (sortMode !== 'group-color') return []
    const map = new Map<WorkoutColorToken, EnrichedWorkout[]>()
    for (const item of filteredLogs) {
      const arr = map.get(item.workout.colorId) ?? []
      arr.push(item)
      map.set(item.workout.colorId, arr)
    }
    return WORKOUT_COLORS.filter((c) => map.has(c.id)).map((c) => {
      const items = map.get(c.id)!
      const totalVolume = items.reduce((acc, i) => acc + i.totals.liftedKg, 0)
      return {
        color: c,
        items,
        totalVolume,
      }
    })
  }, [filteredLogs, sortMode])

  const toggleColorFilter = (colorId: WorkoutColorToken) => {
    setSelectedColors((prev) =>
      prev.includes(colorId)
        ? prev.filter((c) => c !== colorId)
        : [...prev, colorId],
    )
  }

  const cycleSort = () => {
    const idx = SORT_OPTIONS.findIndex((o) => o.value === sortMode)
    setSortMode(SORT_OPTIONS[(idx + 1) % SORT_OPTIONS.length].value)
  }

  const currentSortOption = SORT_OPTIONS.find((o) => o.value === sortMode)
  const currentSortLabel = currentSortOption
    ? lang === 'en'
      ? currentSortOption.labelEn
      : currentSortOption.label
    : t('Plus récentes', 'Newest')

  if (selectedWorkout) {
    return (
      <WorkoutDetailView
        workout={selectedWorkout}
        onBack={() => setSelectedWorkoutId(null)}
        onTrainAgain={(w) => onTrainAgain(w)}
      />
    )
  }

  /** Compact lifted weight: 820 kg, 13,3 t, 171 t (fits the narrow stat tiles). */
  const tonnage = (kg: number): { value: string; unit: string } =>
    kg < 1000
      ? { value: formatFrenchNumber(Math.round(kg)), unit: 'kg' }
      : kg < 100000
        ? { value: formatFrenchNumber(Math.round(kg / 100) / 10), unit: 't' }
        : { value: formatFrenchNumber(Math.round(kg / 1000)), unit: 't' }

  const renderWorkoutCard = (item: EnrichedWorkout) => {
    const stats = [
      { key: 'heaviest', label: t('Plus lourd', 'Heaviest'), value: item.totals.heaviestKg, unit: 'kg' },
      { key: 'sets', label: t('Séries', 'Sets'), value: item.totals.sets },
      { key: 'reps', label: 'Reps', value: item.totals.reps },
      { key: 'lifted', label: t('Soulevé', 'Lifted'), ...tonnage(item.totals.liftedKg) },
    ]
    return (
      <BentoBox
        key={item.workout.id}
        span={2}
        onClick={() => setSelectedWorkoutId(item.workout.id)}
        className="state-layer space-y-3 rounded-[28px] p-4"
      >
        <div className="flex items-start gap-3.5">
          <WorkoutAvatar
            shapeKey={item.workout.templateId ?? item.workout.title}
            name={item.workout.title}
            colorId={item.workout.colorId}
          />
          <div className="min-w-0 flex-1">
            <p className="text-label-large text-on-surface-variant">{item.dateLabel}</p>
            <h3 className="text-title-large-emphasized leading-tight text-on-surface">
              {item.workout.title}
            </h3>
          </div>
        </div>
        <p className="line-clamp-2 text-body-medium text-on-surface-variant">
          {item.exerciseNames.join(', ')}
        </p>
        <div className="grid grid-cols-4 gap-[3px] tabular-nums">
          {stats.map((stat, i) => (
            <div
              key={stat.key}
              className={cn(
                'min-w-0 bg-surface-container-high px-2.5 py-2',
                i === 0 ? 'rounded-l-[18px] rounded-r-[4px]' : i === stats.length - 1 ? 'rounded-l-[4px] rounded-r-[18px]' : 'rounded-[4px]',
              )}
            >
              <p className="truncate text-title-medium-emphasized text-on-surface">
                {stat.value}
                {stat.unit && <span className="text-label-medium text-on-surface-variant"> {stat.unit}</span>}
              </p>
              <p className="truncate text-label-small text-on-surface-variant">{stat.label}</p>
            </div>
          ))}
        </div>
      </BentoBox>
    )
  }

  /** Year / month summary: big label, toggle, color breakdown and 4 key figures. */
  const renderGroupHeader = ({
    level,
    label,
    open,
    onToggle,
    colorList,
    onColors,
    colorsLabel,
    figures,
    filtered,
  }: {
    level: 'year' | 'month'
    label: string
    open: boolean
    onToggle: () => void
    colorList: WorkoutColorToken[]
    onColors: () => void
    colorsLabel: string
    figures: { workouts: number; sets: number; liftedKg: number; reps: number }
    filtered?: boolean
  }) => {
    const isYear = level === 'year'
    const items = [
      { key: 'w', value: formatFrenchNumber(figures.workouts), label: t('séances', 'workouts') },
      { key: 's', value: formatFrenchNumber(figures.sets), label: t('séries', 'sets') },
      {
        key: 'kg',
        value: `${tonnage(figures.liftedKg).value} ${tonnage(figures.liftedKg).unit}`,
        label: t('soulevés', 'lifted'),
      },
      { key: 'r', value: formatFrenchNumber(figures.reps), label: 'reps' },
    ]
    return (
      <div
        className={cn(
          'rounded-[32px] p-4 pb-3',
          isYear ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container-high text-on-surface',
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-2 text-left">
            <span
              className={cn(
                'truncate tabular-nums',
                isYear ? 'text-display-small-emphasized' : 'text-headline-small-emphasized',
              )}
            >
              {label}
            </span>
            {filtered && (
              <span className="rounded-full bg-tertiary-container px-2.5 py-0.5 text-label-medium-emphasized text-on-tertiary-container">
                {t('Filtré', 'Filtered')}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onColors}
            aria-label={colorsLabel}
            className={cn(
              'state-layer flex h-9 items-center gap-1 rounded-full px-3',
              isYear ? 'bg-on-primary-container/10' : 'bg-surface-container-highest',
            )}
          >
            {colorList.map((colorId) => (
              <span
                key={colorId}
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: getWorkoutColor(colorId).hex }}
              />
            ))}
          </button>
          <button
            type="button"
            onClick={onToggle}
            aria-label={isYear ? t("Déplier l'année", 'Expand year') : t('Déplier le mois', 'Expand month')}
            className={cn(
              'state-layer flex h-10 w-10 items-center justify-center rounded-full',
              isYear ? 'bg-primary text-on-primary' : 'bg-secondary-container text-on-secondary-container',
            )}
          >
            <ChevronDown className={cn('h-5 w-5 transition-transform', open && 'rotate-180')} />
          </button>
        </div>
        <button type="button" onClick={onToggle} className="mt-2 grid w-full grid-cols-4 gap-2 text-left tabular-nums">
          {items.map((it) => (
            <span key={it.key} className="min-w-0">
              <span className="block truncate text-title-large-emphasized">{it.value}</span>
              <span className={cn('block truncate text-label-medium', isYear ? 'opacity-80' : 'text-on-surface-variant')}>
                {it.label}
              </span>
            </span>
          ))}
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <PageHeader
        title={t('Journal', 'Training Log')}
        onBack={onBack}
        actions={
          <Button size="sm" variant="tonal" icon={ArrowUpDown} onClick={cycleSort}>
            {currentSortLabel}
          </Button>
        }
      />

      {/* Barre de recherche */}
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder={t('Rechercher une séance ou un exercice…', 'Search a workout or exercise…')}
      />

      {/* Barre de filtrage par couleur des workouts */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        <Chip
          selected={selectedColors.length === 0}
          onClick={() => setSelectedColors([])}
        >
          {t('Toutes', 'All')} ({enrichedLogs.length})
        </Chip>

        {colorCounts.map((c) => {
          const active = selectedColors.includes(c.id)
          return (
            <Chip
              key={c.id}
              selected={active}
              showCheck={false}
              onClick={() => toggleColorFilter(c.id)}
            >
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: c.hex }}
              />
              <span>{getWorkoutColor(c.id).defaultTag}</span>
              <span className="tabular-nums opacity-70">{c.count}</span>
            </Chip>
          )
        })}
      </div>

      {/* Résultats */}
      {filteredLogs.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={
            logs.length === 0
              ? t('Aucune séance enregistrée', 'No workouts logged yet')
              : t('Aucun résultat', 'No matching workouts')
          }
          description={
            logs.length === 0
              ? t(
                  'Tes séances terminées apparaîtront ici.',
                  'Finished workouts will show up here.',
                )
              : t(
                  'Aucune séance ne correspond aux filtres actifs.',
                  'No workout matches the active filters.',
                )
          }
          actions={
            logs.length > 0 && (query.trim() !== '' || selectedColors.length > 0) ? (
              <Button
                size="sm"
                variant="tonal"
                onClick={() => {
                  setQuery('')
                  setSelectedColors([])
                }}
              >
                {t('Réinitialiser les filtres', 'Reset filters')}
              </Button>
            ) : undefined
          }
        />
      ) : sortMode === 'group-color' ? (
        <div className="space-y-4">
          {groupedByColor.map((group) => (
            <div key={group.color.id} className="space-y-2.5">
              <div className="flex items-center justify-between gap-3 rounded-[28px] bg-surface-container-high px-4 py-3">
                <div className="flex items-center gap-3">
                  <span
                    className="h-6 w-6 rounded-full"
                    style={{ backgroundColor: group.color.hex }}
                  />
                  <div>
                    <p className="text-title-large-emphasized text-on-surface">
                      {getWorkoutColor(group.color.id).defaultTag}
                    </p>
                    <p className="text-body-medium text-on-surface-variant">
                      {lang === 'en'
                        ? `${group.items.length} workout${group.items.length > 1 ? 's' : ''}`
                        : `${group.items.length} séance${group.items.length > 1 ? 's' : ''}`}
                    </p>
                  </div>
                </div>
                <p className="text-title-medium-emphasized text-on-surface tabular-nums">
                  {formatFrenchNumber(group.totalVolume)} kg
                </p>
              </div>
              <div className="space-y-3">
                {take(group.items).map(renderWorkoutCard)}
              </div>
            </div>
          ))}
        </div>
      ) : sortMode === 'volume' || sortMode === 'heaviest' ? (
        <div className="space-y-3">{take(filteredLogs).map(renderWorkoutCard)}</div>
      ) : (
        <div className="space-y-4">
          {groupedByYear.map((yearGroup) => {
            if (hasFilter && budget.left === 0) {
              budget.cut = true
              return null
            }
            const yearOpen = hasFilter
              ? true
              : (openYears[yearGroup.year] ?? true)

            return (
              <div key={yearGroup.year} className="space-y-3">
                {renderGroupHeader({
                  level: 'year',
                  label: String(yearGroup.year),
                  open: yearOpen,
                  filtered: hasFilter,
                  onToggle: () =>
                    setOpenYears((prev) => ({
                      ...prev,
                      [yearGroup.year]: !yearOpen,
                    })),
                  colorList: yearGroup.colorList,
                  colorsLabel: t(`Répartition couleurs ${yearGroup.year}`, `Color breakdown ${yearGroup.year}`),
                  onColors: () => {
                    const allItems = yearGroup.months.flatMap((m) => m.items)
                    const counts = new Map<WorkoutColorToken, number>()
                    for (const it of allItems) {
                      counts.set(it.workout.colorId, (counts.get(it.workout.colorId) ?? 0) + 1)
                    }
                    setColorPopup({
                      title: `${t('Séances', 'Workouts')} · ${yearGroup.year}`,
                      rows: WORKOUT_COLORS.filter((c) => counts.has(c.id)).map((c) => ({
                        colorId: c.id,
                        hex: c.hex,
                        label: getWorkoutColor(c.id).defaultTag,
                        count: counts.get(c.id)!,
                      })),
                    })
                  },
                  figures: {
                    workouts: yearGroup.workoutsCount,
                    sets: yearGroup.sets,
                    liftedKg: yearGroup.liftedKg,
                    reps: yearGroup.reps,
                  },
                })}

                {yearOpen && (
                  <div className="space-y-3">
                    {yearGroup.months.map((month) => {
                      if (hasFilter && budget.left === 0) {
                        budget.cut = true
                        return null
                      }
                      const monthOpen = hasFilter
                        ? true
                        : (openMonths[month.id] ?? false)

                      return (
                        <div key={month.id} className="space-y-3">
                          {renderGroupHeader({
                            level: 'month',
                            label: month.label,
                            open: monthOpen,
                            onToggle: () =>
                              setOpenMonths((prev) => ({
                                ...prev,
                                [month.id]: !monthOpen,
                              })),
                            colorList: month.colorList,
                            colorsLabel: t(`Répartition couleurs ${month.label}`, `Color breakdown ${month.label}`),
                            onColors: () => {
                              const counts = new Map<WorkoutColorToken, number>()
                              for (const it of month.items) {
                                counts.set(it.workout.colorId, (counts.get(it.workout.colorId) ?? 0) + 1)
                              }
                              setColorPopup({
                                title: `${t('Séances', 'Workouts')} · ${month.label}`,
                                rows: WORKOUT_COLORS.filter((c) => counts.has(c.id)).map((c) => ({
                                  colorId: c.id,
                                  hex: c.hex,
                                  label: getWorkoutColor(c.id).defaultTag,
                                  count: counts.get(c.id)!,
                                })),
                              })
                            },
                            figures: {
                              workouts: month.workoutsCount,
                              sets: month.sets,
                              liftedKg: month.liftedKg,
                              reps: month.reps,
                            },
                          })}

                          {monthOpen && (
                            <div className="space-y-3">
                              {take(month.items).map(renderWorkoutCard)}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
      {budget.cut && sentinel}
      <Sheet
        open={Boolean(colorPopup)}
        onOpenChange={(open) => {
          if (!open) setColorPopup(null)
        }}
      >
        {colorPopup && (
          <>
            <SheetHeader
              title={colorPopup.title}
              description={t('Répartition des séances par couleur', 'Workout breakdown by color')}
            />
            <div className="space-y-2.5 pb-4">
              {colorPopup.rows.map((row) => (
                <div
                  key={row.colorId}
                  className="flex items-center justify-between text-body-medium"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: row.hex }}
                    />
                    <span className="font-medium text-on-surface tabular-nums">
                      {lang === 'en'
                        ? `${row.count} workout${row.count > 1 ? 's' : ''}`
                        : `${row.count} séance${row.count > 1 ? 's' : ''}`}
                    </span>
                  </div>
                  <span className="text-body-small text-outline">{row.label}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </Sheet>
    </div>
  )
}
