import { useMemo, useState } from 'react'
import {
  ArrowUpDown,
  ChevronDown,
  X,
} from 'lucide-react'
import { BentoBox } from '@/components/ui/BentoBox'
import { getExerciseById } from '@/data/exerciseCatalog'
import { getWorkoutColor, WORKOUT_COLORS } from '@/data/workoutColors'
import { WorkoutDetailView } from '@/features/logbook/WorkoutDetailView'
import { computeWorkoutTotals, type WorkoutTotals } from '@/lib/statsEngine'
import { toLocalIso } from '@/lib/clock'
import { useI18n } from '@/lib/i18n'
import { useGrowingLimit } from '../../../../src/lib/growingList'
import { formatDate, workoutTimeMs } from '../../../../src/lib/logsOrder'
import { cn, formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { LoggedWorkout, WorkoutColorToken } from '@/types/workout'
import { PageHeader } from '@/components/ui/PageHeader'
import { IconButton } from '@/components/ui/IconButton'
import { SearchField } from '@/components/ui/SearchField'
import { Chip } from '@/components/ui/Chip'
import { useOverlayDismiss } from '@/components/ui/useOverlayDismiss'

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
  useOverlayDismiss(Boolean(colorPopup), () => setColorPopup(null))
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

  const renderWorkoutCard = (item: EnrichedWorkout) => {
    const colorHex = getWorkoutColor(item.workout.colorId).hex
    return (
      <div key={item.workout.id} className="space-y-1.5">
        <p className="px-1 text-[13px] font-semibold text-zinc-300">
          {item.dateLabel}
        </p>
        <BentoBox
          span={2}
          accentColor={colorHex}
          onClick={() => setSelectedWorkoutId(item.workout.id)}
          className="space-y-3 py-3.5 pr-4 pl-5"
        >
          <div>
            <h3 className="text-[16px] font-bold leading-snug text-white">
              {item.workout.title}
            </h3>
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400">
              {item.exerciseNames.join(', ')}
            </p>
          </div>

          <div className="grid grid-cols-4 gap-2 border-t border-white/[0.06] pt-2.5 tabular-nums">
            <div>
              <p className="text-[10px] text-zinc-500">{t('Plus lourd', 'Heaviest')}</p>
              <p className="mt-0.5 text-[13px] font-semibold text-white">
                {item.totals.heaviestKg}{' '}
                <span className="text-[11px] font-normal text-zinc-400">kg</span>
              </p>
            </div>
            <div>
              <p className="text-[10px] text-zinc-500">{t('Séries', 'Sets')}</p>
              <p className="mt-0.5 text-[13px] font-semibold text-white">
                {item.totals.sets}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-zinc-500">Reps</p>
              <p className="mt-0.5 text-[13px] font-semibold text-white">
                {item.totals.reps}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-zinc-500">{t('Poids soulevé', 'Weight lifted')}</p>
              <p className="mt-0.5 text-[13px] font-semibold text-white">
                {formatFrenchNumber(item.totals.liftedKg)}{' '}
                <span className="text-[11px] font-normal text-zinc-400">kg</span>
              </p>
            </div>
          </div>
        </BentoBox>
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
          <button
            type="button"
            onClick={cycleSort}
            className="bento-surface flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-zinc-200 active:scale-95"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-zinc-400" />
            <span>{currentSortLabel}</span>
          </button>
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
            <button
              key={c.id}
              type="button"
              onClick={() => toggleColorFilter(c.id)}
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all active:scale-95',
                active
                  ? 'border-white/40 bg-white/[0.12] text-white'
                  : 'border-white/[0.08] bg-[#141416] text-zinc-300 hover:border-white/20',
              )}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: c.hex }}
              />
              <span>{getWorkoutColor(c.id).defaultTag}</span>
              <span className="text-[11px] text-zinc-500 tabular-nums">
                {c.count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Résultats */}
      {filteredLogs.length === 0 ? (
        <BentoBox span={2} className="space-y-3 p-6 text-center text-sm text-zinc-500">
          <p>
            {logs.length === 0
              ? t(
                  'Aucune séance pour l’instant. Tes séances terminées apparaîtront ici.',
                  'No workouts yet. Finished workouts will show up here.',
                )
              : t(
                  'Aucune séance ne correspond aux filtres actifs.',
                  'No workout matches the active filters.',
                )}
          </p>
          {logs.length > 0 && (query.trim() !== '' || selectedColors.length > 0) && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setSelectedColors([])
              }}
              className="rounded-full bg-white/[0.1] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/[0.16]"
            >
              {t('Réinitialiser les filtres', 'Reset filters')}
            </button>
          )}
        </BentoBox>
      ) : sortMode === 'group-color' ? (
        <div className="space-y-4">
          {groupedByColor.map((group) => (
            <div key={group.color.id} className="space-y-2.5">
              <BentoBox
                span={2}
                accentColor={group.color.hex}
                className="flex items-center justify-between py-3 pr-4 pl-5"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: group.color.hex }}
                  />
                  <div>
                    <p className="text-[15px] font-bold text-white">
                      {getWorkoutColor(group.color.id).defaultTag}
                    </p>
                    <p className="text-xs text-zinc-400">
                      {lang === 'en'
                        ? `${group.items.length} workout${group.items.length > 1 ? 's' : ''}`
                        : `${group.items.length} séance${group.items.length > 1 ? 's' : ''}`}
                    </p>
                  </div>
                </div>
                <p className="text-sm font-semibold text-white tabular-nums">
                  {formatFrenchNumber(group.totalVolume)} kg
                </p>
              </BentoBox>
              <div className="space-y-3 pl-2">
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
                <BentoBox span={2} className="p-0">
                  <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenYears((prev) => ({
                          ...prev,
                          [yearGroup.year]: !yearOpen,
                        }))
                      }
                      className="flex flex-1 items-center gap-2 text-left"
                    >
                      <span className="text-[17px] font-bold text-white tabular-nums">
                        {yearGroup.year}
                      </span>
                      {hasFilter && (
                        <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-medium text-zinc-300">
                          {t('Filtré', 'Filtered')}
                        </span>
                      )}
                    </button>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          const allItems = yearGroup.months.flatMap((m) => m.items)
                          const counts = new Map<WorkoutColorToken, number>()
                          for (const it of allItems) {
                            counts.set(
                              it.workout.colorId,
                              (counts.get(it.workout.colorId) ?? 0) + 1,
                            )
                          }
                          setColorPopup({
                            title: `${t('Séances', 'Workouts')} · ${yearGroup.year}`,
                            rows: WORKOUT_COLORS.filter((c) => counts.has(c.id)).map(
                              (c) => ({
                                colorId: c.id,
                                hex: c.hex,
                                label: getWorkoutColor(c.id).defaultTag,
                                count: counts.get(c.id)!,
                              }),
                            ),
                          })
                        }}
                        aria-label={t(`Répartition couleurs ${yearGroup.year}`, `Color breakdown ${yearGroup.year}`)}
                        className="flex items-center gap-1 rounded-full bg-white/[0.07] px-2.5 py-1.5 transition-colors hover:bg-white/[0.12] active:scale-95"
                      >
                        {yearGroup.colorList.map((colorId) => (
                          <span
                            key={colorId}
                            className="h-2 w-2 rounded-full"
                            style={{
                              backgroundColor: getWorkoutColor(colorId).hex,
                            }}
                          />
                        ))}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenYears((prev) => ({
                            ...prev,
                            [yearGroup.year]: !yearOpen,
                          }))
                        }
                        aria-label={t("Déplier l'année", 'Expand year')}
                        className="p-0.5"
                      >
                        <ChevronDown
                          className={cn(
                            'h-4 w-4 text-zinc-400 transition-transform',
                            yearOpen && 'rotate-180',
                          )}
                        />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setOpenYears((prev) => ({
                        ...prev,
                        [yearGroup.year]: !yearOpen,
                      }))
                    }
                    className="w-full text-left"
                  >
                    <div className="grid grid-cols-2 gap-y-1.5 px-4 py-3 text-sm tabular-nums">
                      <p className="text-white">
                        <strong className="font-semibold">
                          {formatFrenchNumber(yearGroup.workoutsCount)}
                        </strong>{' '}
                        <span className="text-xs text-zinc-400">{t('séances', 'workouts')}</span>
                      </p>
                      <p className="text-white">
                        <strong className="font-semibold">
                          {formatFrenchNumber(yearGroup.sets)}
                        </strong>{' '}
                        <span className="text-xs text-zinc-400">{t('séries', 'sets')}</span>
                      </p>
                      <p className="text-white">
                        <strong className="font-semibold">
                          {formatFrenchNumber(yearGroup.liftedKg)}
                        </strong>{' '}
                        <span className="text-xs text-zinc-400">kg</span>
                      </p>
                      <p className="text-white">
                        <strong className="font-semibold">
                          {formatFrenchNumber(yearGroup.reps)}
                        </strong>{' '}
                        <span className="text-xs text-zinc-400">reps</span>
                      </p>
                    </div>
                  </button>
                </BentoBox>

                {yearOpen && (
                  <div className="space-y-3 pl-2">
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
                          <BentoBox span={2} className="p-0">
                            <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenMonths((prev) => ({
                                    ...prev,
                                    [month.id]: !monthOpen,
                                  }))
                                }
                                className="flex-1 text-left"
                              >
                                <span className="text-[16px] font-semibold text-white">
                                  {month.label}
                                </span>
                              </button>
                              <div className="flex items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const counts = new Map<
                                      WorkoutColorToken,
                                      number
                                    >()
                                    for (const it of month.items) {
                                      counts.set(
                                        it.workout.colorId,
                                        (counts.get(it.workout.colorId) ?? 0) + 1,
                                      )
                                    }
                                    setColorPopup({
                                      title: `${t('Séances', 'Workouts')} · ${month.label}`,
                                      rows: WORKOUT_COLORS.filter((c) =>
                                        counts.has(c.id),
                                      ).map((c) => ({
                                        colorId: c.id,
                                        hex: c.hex,
                                        label: getWorkoutColor(c.id).defaultTag,
                                        count: counts.get(c.id)!,
                                      })),
                                    })
                                  }}
                                  aria-label={t(`Répartition couleurs ${month.label}`, `Color breakdown ${month.label}`)}
                                  className="flex items-center gap-1 rounded-full bg-white/[0.07] px-2.5 py-1.5 transition-colors hover:bg-white/[0.12] active:scale-95"
                                >
                                  {month.colorList.map((colorId) => (
                                    <span
                                      key={colorId}
                                      className="h-2 w-2 rounded-full"
                                      style={{
                                        backgroundColor:
                                          getWorkoutColor(colorId).hex,
                                      }}
                                    />
                                  ))}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenMonths((prev) => ({
                                      ...prev,
                                      [month.id]: !monthOpen,
                                    }))
                                  }
                                  aria-label={t('Déplier le mois', 'Expand month')}
                                  className="p-0.5"
                                >
                                  <ChevronDown
                                    className={cn(
                                      'h-4 w-4 text-zinc-400 transition-transform',
                                      monthOpen && 'rotate-180',
                                    )}
                                  />
                                </button>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setOpenMonths((prev) => ({
                                  ...prev,
                                  [month.id]: !monthOpen,
                                }))
                              }
                              className="w-full text-left"
                            >
                              <div className="grid grid-cols-2 gap-y-1.5 px-4 py-3 text-sm tabular-nums">
                                <p className="text-white">
                                  <strong className="font-semibold">
                                    {formatFrenchNumber(month.workoutsCount)}
                                  </strong>{' '}
                                  <span className="text-xs text-zinc-400">
                                    {t('séances', 'workouts')}
                                  </span>
                                </p>
                                <p className="text-white">
                                  <strong className="font-semibold">
                                    {formatFrenchNumber(month.sets)}
                                  </strong>{' '}
                                  <span className="text-xs text-zinc-400">
                                    {t('séries', 'sets')}
                                  </span>
                                </p>
                                <p className="text-white">
                                  <strong className="font-semibold">
                                    {formatFrenchNumber(month.liftedKg)}
                                  </strong>{' '}
                                  <span className="text-xs text-zinc-400">
                                    kg
                                  </span>
                                </p>
                                <p className="text-white">
                                  <strong className="font-semibold">
                                    {formatFrenchNumber(month.reps)}
                                  </strong>{' '}
                                  <span className="text-xs text-zinc-400">
                                    reps
                                  </span>
                                </p>
                              </div>
                            </button>
                          </BentoBox>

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
      {colorPopup && (
        <div
          onClick={() => setColorPopup(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={colorPopup.title}
            onClick={(e) => e.stopPropagation()}
            className="bento-surface w-full max-w-md space-y-3 rounded-[24px] p-5"
          >
            <div className="flex items-center justify-between">
              <p className="text-[16px] font-bold text-white">
                {colorPopup.title}
              </p>
              <IconButton
                variant="subtle"
                size="xs"
                icon={X}
                iconClassName="h-4 w-4"
                label={t('Fermer', 'Close')}
                onClick={() => setColorPopup(null)}
              />
            </div>
            <div className="space-y-2.5">
              {colorPopup.rows.map((row) => (
                <div
                  key={row.colorId}
                  className="flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: row.hex }}
                    />
                    <span className="font-medium text-white tabular-nums">
                      {lang === 'en'
                        ? `${row.count} workout${row.count > 1 ? 's' : ''}`
                        : `${row.count} séance${row.count > 1 ? 's' : ''}`}
                    </span>
                  </div>
                  <span className="text-xs text-zinc-500">{row.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
