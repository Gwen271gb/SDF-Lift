import { useMemo, useState } from 'react'
import {
  ArrowDownAZ,
  ArrowLeft,
  Copy,
  Dumbbell,
  HelpCircle,
  History,
  ListOrdered,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Trophy,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Drawer } from 'vaul'
import { AppDrawerPortal } from '@/components/layout/AppDrawerPortal'
import { BentoBox } from '@/components/ui/BentoBox'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import {
  getAllExercises,
  getMuscleLabel,
  matchesExerciseQuery,
  MUSCLE_LABELS_FR,
} from '@/data/exerciseCatalog'
import { useI18n } from '@/lib/i18n'
import {
  ExerciseDetailView,
  type ExerciseDetailTab,
} from '@/features/stats/ExerciseDetailView'
import {
  StrengthLogBodySvg,
  type BodyMuscleId,
} from '@/features/stats/StrengthLogBodySvg'
import { computeMostTrainedExercises } from '@/lib/statsEngine'
import { cn } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type {
  ExerciseCategory,
  ExerciseDefinition,
  MovementPattern,
} from '@/types/workout'

interface MyExercisesViewProps {
  onBack: () => void
}

const ALL_MUSCLES = Object.keys(MUSCLE_LABELS_FR) as BodyMuscleId[]

const CATEGORIES: Array<{ value: ExerciseCategory; label: string; labelEn: string }> = [
  { value: 'barbell', label: 'Barre', labelEn: 'Barbell' },
  { value: 'dumbbell', label: 'Haltères', labelEn: 'Dumbbell' },
  { value: 'machine', label: 'Machine', labelEn: 'Machine' },
  { value: 'cable', label: 'Poulie', labelEn: 'Cable' },
  { value: 'bodyweight', label: 'Poids corps', labelEn: 'Bodyweight' },
]

const PATTERNS: Array<{ value: MovementPattern; label: string; labelEn: string }> = [
  { value: 'push', label: 'Poussée', labelEn: 'Push' },
  { value: 'pull', label: 'Tirage', labelEn: 'Pull' },
  { value: 'legs', label: 'Jambes', labelEn: 'Legs' },
  { value: 'core', label: 'Tronc', labelEn: 'Core' },
]

interface MuscleFilterTile {
  id: string
  label: string
  labelEn: string
  side: 'front' | 'back'
  viewBox: string
  muscles: BodyMuscleId[]
}

const MUSCLE_FILTER_TILES: MuscleFilterTile[] = [
  {
    id: 'chest',
    label: 'Pectoraux',
    labelEn: 'Chest',
    side: 'front',
    viewBox: '24 68 216 205',
    muscles: ['chest'],
  },
  {
    id: 'back',
    label: 'Dos',
    labelEn: 'Back',
    side: 'back',
    viewBox: '22 54 220 220',
    muscles: ['lats', 'upper_back', 'trapezius', 'lower_back'],
  },
  {
    id: 'shoulders',
    label: 'Épaules',
    labelEn: 'Shoulders',
    side: 'front',
    viewBox: '16 68 232 200',
    muscles: ['shoulders'],
  },
  {
    id: 'arms',
    label: 'Bras',
    labelEn: 'Arms',
    side: 'front',
    viewBox: '10 100 244 205',
    muscles: ['biceps', 'triceps', 'forearms'],
  },
  {
    id: 'glutes',
    label: 'Fessiers',
    labelEn: 'Glutes',
    side: 'back',
    viewBox: '42 208 180 185',
    muscles: ['glutes', 'adductors', 'abductors'],
  },
  {
    id: 'quads',
    label: 'Quadriceps',
    labelEn: 'Quads',
    side: 'front',
    viewBox: '42 268 180 210',
    muscles: ['quads'],
  },
  {
    id: 'hamstrings',
    label: 'Ischios',
    labelEn: 'Hamstrings',
    side: 'back',
    viewBox: '42 275 180 205',
    muscles: ['hamstrings'],
  },
  {
    id: 'abs',
    label: 'Abdos',
    labelEn: 'Abs',
    side: 'front',
    viewBox: '42 125 180 195',
    muscles: ['abs', 'obliques'],
  },
  {
    id: 'calves',
    label: 'Mollets',
    labelEn: 'Calves',
    side: 'back',
    viewBox: '42 385 180 190',
    muscles: ['calves'],
  },
]

export function MyExercisesView({ onBack }: MyExercisesViewProps) {
  const {
    logs,
    customExercises,
    createCustomExercise,
    updateCustomExercise,
    deleteCustomExercise,
  } = useAppData()
  const { t, lang, isEn } = useI18n()

  const [search, setSearch] = useState('')
  const [muscleStripOpen, setMuscleStripOpen] = useState(true)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [sourceFilter, setSourceFilter] = useState<'all' | 'custom'>('all')
  const [categoryFilter, setCategoryFilter] = useState<ExerciseCategory | 'all'>('all')
  const [selectedMuscleTile, setSelectedMuscleTile] = useState<string | null>(null)
  const [sortMode, setSortMode] = useState<'most-used' | 'alpha'>('most-used')

  const [menuExercise, setMenuExercise] = useState<ExerciseDefinition | null>(null)
  const [inspectTarget, setInspectTarget] = useState<{
    exerciseId: string
    tab: ExerciseDetailTab
  } | null>(null)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<ExerciseDefinition | null>(null)

  const [name, setName] = useState('')
  const [category, setCategory] = useState<ExerciseCategory>('machine')
  const [pattern, setPattern] = useState<MovementPattern>('push')
  const [primaryMuscles, setPrimaryMuscles] = useState<BodyMuscleId[]>(['chest'])
  const [secondaryMuscles, setSecondaryMuscles] = useState<BodyMuscleId[]>([])
  const [muscleRoleTab, setMuscleRoleTab] = useState<'primary' | 'secondary'>(
    'primary',
  )

  const usageMap = useMemo(() => {
    const items = computeMostTrainedExercises(logs)
    return new Map(items.map((i) => [i.exerciseId, i.sessionsCount]))
  }, [logs])

  const activeTile = useMemo(
    () => MUSCLE_FILTER_TILES.find((t) => t.id === selectedMuscleTile) ?? null,
    [selectedMuscleTile],
  )

  const list = useMemo(() => {
    const base =
      sourceFilter === 'custom' ? customExercises : getAllExercises()

    const filtered = base.filter((e) => {
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false
      if (activeTile) {
        const hitsTile = activeTile.muscles.some(
          (m) => e.primaryMuscles.includes(m) || e.secondaryMuscles.includes(m),
        )
        if (!hitsTile) return false
      }
      return matchesExerciseQuery(e, search)
    })

    return [...filtered].sort((a, b) => {
      if (sortMode === 'alpha') return a.name.localeCompare(b.name, lang)
      const sa = usageMap.get(a.id) ?? 0
      const sb = usageMap.get(b.id) ?? 0
      if (sb !== sa) return sb - sa
      if (Boolean(a.isCustom) !== Boolean(b.isCustom)) {
        return a.isCustom ? -1 : 1
      }
      return a.name.localeCompare(b.name, lang)
    })
  }, [
    search,
    sourceFilter,
    categoryFilter,
    activeTile,
    sortMode,
    customExercises,
    usageMap,
    lang,
  ])

  const openCreate = (seed?: ExerciseDefinition) => {
    setEditing(null)
    setName(seed ? `${seed.name} (Perso)` : '')
    setCategory(seed?.category ?? 'machine')
    setPattern(seed?.pattern ?? 'push')
    setPrimaryMuscles(seed?.primaryMuscles ?? ['chest'])
    setSecondaryMuscles(seed?.secondaryMuscles ?? [])
    setMuscleRoleTab('primary')
    setEditorOpen(true)
  }

  const openEdit = (ex: ExerciseDefinition) => {
    setEditing(ex)
    setName(ex.name)
    setCategory(ex.category)
    setPattern(ex.pattern)
    setPrimaryMuscles(ex.primaryMuscles)
    setSecondaryMuscles(ex.secondaryMuscles)
    setMuscleRoleTab('primary')
    setEditorOpen(true)
  }

  const toggleMuscle = (m: BodyMuscleId) => {
    if (muscleRoleTab === 'primary') {
      setSecondaryMuscles((prev) => prev.filter((x) => x !== m))
      setPrimaryMuscles((prev) =>
        prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m],
      )
    } else {
      setPrimaryMuscles((prev) => prev.filter((x) => x !== m))
      setSecondaryMuscles((prev) =>
        prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m],
      )
    }
  }

  const handleSave = () => {
    if (!name.trim()) {
      toast.error(t("Donne un nom à l'exercice", 'Give the exercise a name'))
      return
    }
    if (primaryMuscles.length === 0) {
      toast.error(t('Sélectionne au moins un muscle principal', 'Select at least one primary muscle'))
      return
    }

    if (editing) {
      updateCustomExercise(editing.id, {
        name: name.trim(),
        category,
        pattern,
        primaryMuscles,
        secondaryMuscles,
      })
      toast.success(t('Exercice mis à jour', 'Exercise updated'))
    } else {
      createCustomExercise({
        name: name.trim(),
        category,
        pattern,
        primaryMuscles,
        secondaryMuscles,
      })
      toast.success(t('Exercice personnalisé créé', 'Custom exercise created'))
    }
    setEditorOpen(false)
  }

  if (inspectTarget) {
    return (
      <ExerciseDetailView
        exerciseId={inspectTarget.exerciseId}
        initialTab={inspectTarget.tab}
        onBack={() => setInspectTarget(null)}
      />
    )
  }

  return (
    <div className="space-y-3.5 pb-4">
      {/* Header épuré */}
      <header className="flex items-center justify-between pt-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label={t('Retour', 'Back')}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-[#16161a] text-white active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-[21px] font-bold tracking-tight text-white">
              {t('Mes exercices', 'My Exercises')}
            </h1>
            <p className="text-xs text-zinc-500 tabular-nums">
              {list.length}{' '}
              {t(
                `exercice${list.length > 1 ? 's' : ''}`,
                `exercise${list.length > 1 ? 's' : ''}`,
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openCreate()}
          aria-label={t('Créer un exercice', 'Create an exercise')}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.1] bg-[#16161a] text-white active:scale-90"
        >
          <Plus className="h-5 w-5" />
        </button>
      </header>

      {/* Barre recherche + silhouette anatomique + filtres + tri AZ/123 */}
      <div className="flex items-center gap-1.5">
        <div className="bento-surface flex min-w-0 flex-1 items-center gap-2 rounded-full px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Rechercher…', 'Search…')}
            className="w-full bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label={t('Effacer', 'Clear')}
              className="text-zinc-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMuscleStripOpen((v) => !v)}
          aria-label={t('Filtres anatomiques', 'Muscle filters')}
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors',
            muscleStripOpen
              ? 'border-white/25 bg-white/15 text-white'
              : 'border-white/[0.08] bg-[#16161a] text-zinc-400',
          )}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="12" cy="4.5" r="2" />
            <path d="M7.5 8.5C7.5 7.7 8.2 7 9 7h6c.8 0 1.5.7 1.5 1.5V14h-1.8v6.5h-2.1V15h-1.2v5.5H9.3V14H7.5V8.5Z" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => setFiltersOpen((v) => !v)}
          aria-label={t('Filtrer par source ou matériel', 'Filter by source or equipment')}
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors',
            filtersOpen || sourceFilter !== 'all' || categoryFilter !== 'all'
              ? 'border-white/25 bg-white/15 text-white'
              : 'border-white/[0.08] bg-[#16161a] text-zinc-400',
          )}
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() =>
            setSortMode((m) => (m === 'most-used' ? 'alpha' : 'most-used'))
          }
          aria-label={t('Trier alphabétique ou par fréquence', 'Sort alphabetically or by frequency')}
          className="flex h-9 shrink-0 items-center gap-1 rounded-full border border-white/[0.08] bg-[#16161a] px-2.5 text-[11px] font-semibold"
        >
          <ArrowDownAZ
            className={cn(
              'h-3.5 w-3.5',
              sortMode === 'alpha' ? 'text-white' : 'text-zinc-600',
            )}
          />
          <ListOrdered
            className={cn(
              'h-3.5 w-3.5',
              sortMode === 'most-used' ? 'text-white' : 'text-zinc-600',
            )}
          />
        </button>
      </div>

      {/* Panneau filtres source / matériel */}
      {filtersOpen && (
        <BentoBox span={2} className="space-y-2.5 p-3 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { value: 'all', label: t('Tous les exercices', 'All exercises') },
                {
                  value: 'custom',
                  label: t(
                    `Créés par vous (${customExercises.length})`,
                    `Created by you (${customExercises.length})`,
                  ),
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSourceFilter(opt.value)}
                className={cn(
                  'rounded-full border px-3 py-1 font-medium',
                  sourceFilter === opt.value
                    ? 'border-white bg-white text-black'
                    : 'border-white/[0.08] bg-black/40 text-zinc-300',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={cn(
                'shrink-0 rounded-full border px-2.5 py-1 font-medium',
                categoryFilter === 'all'
                  ? 'border-white bg-white text-black'
                  : 'border-white/[0.08] bg-black/40 text-zinc-400',
              )}
            >
              {t('Tout matériel', 'All equipment')}
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setCategoryFilter(c.value)}
                className={cn(
                  'shrink-0 rounded-full border px-2.5 py-1 font-medium',
                  categoryFilter === c.value
                    ? 'border-white bg-white text-black'
                    : 'border-white/[0.08] bg-black/40 text-zinc-400',
                )}
              >
                {isEn ? c.labelEn : c.label}
              </button>
            ))}
          </div>
        </BentoBox>
      )}

      {/* Bandeau horizontal de filtres musculaires anatomiques */}
      {muscleStripOpen && (
        <BentoBox span={2} className="p-2">
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {MUSCLE_FILTER_TILES.map((tile) => {
              const active = selectedMuscleTile === tile.id
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() =>
                    setSelectedMuscleTile((cur) =>
                      cur === tile.id ? null : tile.id,
                    )
                  }
                  className={cn(
                    'flex w-[74px] shrink-0 flex-col items-center rounded-2xl border p-1.5 transition-all active:scale-95',
                    active
                      ? 'border-white/40 bg-white/[0.08]'
                      : 'border-white/[0.06] bg-black/40 hover:border-white/20',
                  )}
                >
                  <StrengthLogBodySvg
                    side={tile.side}
                    viewBox={tile.viewBox}
                    selectedMuscle={null}
                    onSelectMuscle={() => {}}
                    getMuscleFill={(m) =>
                      tile.muscles.includes(m) ? '#f06c64' : '#8e95a3'
                    }
                    className="h-[62px] w-full"
                  />
                  <span
                    className={cn(
                      'mt-1 truncate text-[10px] font-medium',
                      active ? 'text-white' : 'text-zinc-400',
                    )}
                  >
                    {isEn ? tile.labelEn : tile.label}
                  </span>
                </button>
              )
            })}
          </div>
        </BentoBox>
      )}

      {/* Liste des exercices */}
      {list.length === 0 ? (
        <BentoBox
          span={2}
          className="space-y-2 p-6 text-center text-xs text-zinc-500"
        >
          <p>{t('Aucun exercice ne correspond aux filtres actifs.', 'No exercises match the active filters.')}</p>
          <div className="flex justify-center gap-3 pt-1">
            {(selectedMuscleTile ||
              sourceFilter !== 'all' ||
              categoryFilter !== 'all' ||
              search) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedMuscleTile(null)
                  setSourceFilter('all')
                  setCategoryFilter('all')
                  setSearch('')
                }}
                className="font-semibold text-zinc-300"
              >
                {t('Réinitialiser les filtres', 'Reset filters')}
              </button>
            )}
            <button
              type="button"
              onClick={() => openCreate()}
              className="font-semibold text-white"
            >
              {t('+ Créer un exercice', '+ Create an exercise')}
            </button>
          </div>
        </BentoBox>
      ) : (
        <BentoBox span={2} className="divide-y divide-white/[0.06] p-0">
          {list.map((ex) => {
            const loggedCount = usageMap.get(ex.id) ?? 0
            return (
              <div
                key={ex.id}
                className="flex items-center justify-between gap-2.5 px-3.5 py-3"
              >
                <button
                  type="button"
                  onClick={() =>
                    setInspectTarget({ exerciseId: ex.id, tab: 'records' })
                  }
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <span
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-xl',
                      ex.isCustom
                        ? 'bg-white/15 text-white'
                        : 'bg-white/[0.06] text-zinc-400',
                    )}
                  >
                    <Dumbbell className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-[14px] font-semibold text-white">
                        {ex.name}
                      </p>
                      {ex.isCustom && (
                        <span className="shrink-0 rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[9px] font-medium text-zinc-300">
                          {t('Perso', 'Custom')}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-zinc-500 tabular-nums">
                      <span className="font-semibold text-zinc-300">
                        {loggedCount}
                      </span>{' '}
                      {t(
                        `séance${loggedCount > 1 ? 's' : ''}`,
                        `logged session${loggedCount !== 1 ? 's' : ''}`,
                      )}{' '}
                      ·{' '}
                      {ex.primaryMuscles
                        .map((m) => getMuscleLabel(m, lang))
                        .join(', ')}
                    </p>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      setInspectTarget({ exerciseId: ex.id, tab: 'about' })
                    }
                    aria-label={t(`Infos ${ex.name}`, `Info ${ex.name}`)}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:text-white"
                  >
                    <HelpCircle className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMenuExercise(ex)}
                    aria-label={t(`Options ${ex.name}`, `Options for ${ex.name}`)}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:text-white"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )
          })}
        </BentoBox>
      )}

      {/* Menu contextuel d'un exercice ⋮ */}
      {menuExercise && (
        <div
          onClick={() => setMenuExercise(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bento-surface w-full max-w-md divide-y divide-white/[0.06] overflow-hidden rounded-[24px]"
          >
            <div className="px-4 py-3">
              <p className="text-sm font-bold text-white">{menuExercise.name}</p>
              <p className="text-xs text-zinc-500">
                {menuExercise.primaryMuscles
                  .map((m) => getMuscleLabel(m, lang))
                  .join(', ')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const ex = menuExercise
                setMenuExercise(null)
                setInspectTarget({ exerciseId: ex.id, tab: 'records' })
              }}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm text-white active:bg-white/[0.04]"
            >
              <Trophy className="h-4 w-4 text-zinc-300" />
              {t('Records & statistiques', 'Records & stats')}
            </button>
            <button
              type="button"
              onClick={() => {
                const ex = menuExercise
                setMenuExercise(null)
                setInspectTarget({ exerciseId: ex.id, tab: 'history' })
              }}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm text-white active:bg-white/[0.04]"
            >
              <History className="h-4 w-4 text-zinc-300" />
              {t('Historique complet', 'Full history')}
            </button>
            {menuExercise.isCustom ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const ex = menuExercise
                    setMenuExercise(null)
                    openEdit(ex)
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm text-white active:bg-white/[0.04]"
                >
                  <Pencil className="h-4 w-4 text-zinc-300" />
                  {t("Modifier l'exercice", 'Edit exercise')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const ex = menuExercise
                    setMenuExercise(null)
                    deleteCustomExercise(ex.id)
                    toast.success(t('Exercice supprimé', 'Exercise deleted'))
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm text-rose-400 active:bg-white/[0.04]"
                >
                  <Trash2 className="h-4 w-4" />
                  {t('Supprimer', 'Delete')}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const ex = menuExercise
                  setMenuExercise(null)
                  openCreate(ex)
                }}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm text-white active:bg-white/[0.04]"
              >
                <Copy className="h-4 w-4 text-zinc-300" />
                {t('Dupliquer en exercice personnalisé', 'Duplicate as custom exercise')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tiroir Création / Édition Exercice */}
      <Drawer.Root open={editorOpen} onOpenChange={setEditorOpen}>
        <AppDrawerPortal>
          <Drawer.Overlay className="fixed inset-0 z-40 bg-black/80 backdrop-blur-xs" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[min(92dvh,calc(100%-3.25rem))] max-w-md flex-col rounded-t-[30px] border-t border-white/10 bg-[#0d0d10] px-4 pt-3 pb-safe outline-none">
            <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-white/20" />
            <div className="mb-3 flex items-center justify-between">
              <Drawer.Title className="text-[18px] font-bold text-white">
                {editing ? t("Modifier l'exercice", 'Edit exercise') : t('Nouvel exercice', 'New exercise')}
              </Drawer.Title>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-zinc-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <Drawer.Description className="sr-only">
              {t('Définir nom, catégorie et muscles sollicités', 'Set name, category and muscles worked')}
            </Drawer.Description>

            <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto pb-4 text-xs">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('Nom (ex: Belt Squat, Pendulum Squat…)', 'Name (e.g. Belt Squat, Pendulum Squat…)')}
                className="w-full rounded-2xl border border-white/[0.08] bg-black/45 px-3.5 py-3 text-sm font-semibold text-white outline-none"
              />

              <div className="space-y-1.5">
                <p className="font-semibold text-zinc-400">{t('Équipement', 'Equipment')}</p>
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setCategory(c.value)}
                      className={cn(
                        'shrink-0 rounded-full border px-3 py-1.5 font-medium',
                        category === c.value
                          ? 'border-white bg-white text-black'
                          : 'border-white/[0.08] bg-black/40 text-zinc-300',
                      )}
                    >
                      {isEn ? c.labelEn : c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="font-semibold text-zinc-400">{t('Mouvement', 'Movement')}</p>
                <div className="grid grid-cols-4 gap-1.5">
                  {PATTERNS.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setPattern(p.value)}
                      className={cn(
                        'rounded-full border py-1.5 font-medium',
                        pattern === p.value
                          ? 'border-white bg-white text-black'
                          : 'border-white/[0.08] bg-black/40 text-zinc-300',
                      )}
                    >
                      {isEn ? p.labelEn : p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <SegmentedControl
                  layoutId="custom-ex-muscle-role"
                  value={muscleRoleTab}
                  onChange={setMuscleRoleTab}
                  options={[
                    {
                      value: 'primary',
                      label: t(`Principaux (${primaryMuscles.length})`, `Primary (${primaryMuscles.length})`),
                    },
                    {
                      value: 'secondary',
                      label: t(`Secondaires (${secondaryMuscles.length})`, `Secondary (${secondaryMuscles.length})`),
                    },
                  ]}
                />

                <div className="grid grid-cols-2 items-center gap-2 rounded-[20px] border border-white/[0.05] bg-[#1c1c20] px-3 py-3">
                  <StrengthLogBodySvg
                    side="front"
                    getMuscleFill={(m) =>
                      primaryMuscles.includes(m)
                        ? '#df423a'
                        : secondaryMuscles.includes(m)
                          ? '#f2b8b5'
                          : '#9ca2ae'
                    }
                    selectedMuscle={null}
                    onSelectMuscle={toggleMuscle}
                    className="mx-auto w-[75%]"
                  />
                  <StrengthLogBodySvg
                    side="back"
                    getMuscleFill={(m) =>
                      primaryMuscles.includes(m)
                        ? '#df423a'
                        : secondaryMuscles.includes(m)
                          ? '#f2b8b5'
                          : '#9ca2ae'
                    }
                    selectedMuscle={null}
                    onSelectMuscle={toggleMuscle}
                    className="mx-auto w-[75%]"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {ALL_MUSCLES.map((m) => {
                    const isPrimary = primaryMuscles.includes(m)
                    const isSecondary = secondaryMuscles.includes(m)
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => toggleMuscle(m)}
                        className={cn(
                          'rounded-full border px-2.5 py-1 text-[11px] font-medium',
                          isPrimary
                            ? 'border-[#df423a] bg-[#df423a]/25 text-[#fca5a5]'
                            : isSecondary
                              ? 'border-[#f2b8b5]/50 bg-[#f2b8b5]/15 text-zinc-200'
                              : 'border-white/[0.08] bg-black/40 text-zinc-400',
                        )}
                      >
                        {getMuscleLabel(m, lang)}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="pt-2 pb-4">
              <button
                type="button"
                onClick={handleSave}
                className="flex h-12 w-full items-center justify-center rounded-full bg-white text-sm font-semibold text-black"
              >
                {editing ? t('Enregistrer', 'Save') : t("Créer l'exercice", 'Create exercise')}
              </button>
            </div>
          </Drawer.Content>
        </AppDrawerPortal>
      </Drawer.Root>
    </div>
  )
}
