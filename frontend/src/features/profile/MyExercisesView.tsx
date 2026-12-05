import { useMemo, useState } from 'react'
import {
  ArrowDownAZ,
  Copy,
  Dumbbell,
  HelpCircle,
  History,
  ListOrdered,
  MoreVertical,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
  Trophy,
} from 'lucide-react'
import { toast } from 'sonner'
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
import { Sheet, SheetHeader } from '@/components/ui/Sheet'
import { IconButton } from '@/components/ui/IconButton'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { MenuItem } from '@/components/ui/MenuItem'
import { SearchField } from '@/components/ui/SearchField'
import { Chip } from '@/components/ui/Chip'
import { themeColor } from '@/theme/cssColor'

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
      <PageHeader
        title={t('Mes exercices', 'My Exercises')}
        subtitle={
          <span className="tabular-nums">
            {list.length}{' '}
            {t(
              `exercice${list.length > 1 ? 's' : ''}`,
              `exercise${list.length > 1 ? 's' : ''}`,
            )}
          </span>
        }
        onBack={onBack}
        actions={
          <IconButton
            icon={Plus}
            label={t('Créer un exercice', 'Create an exercise')}
            onClick={() => openCreate()}
          />
        }
      />

      {/* Barre recherche + silhouette anatomique + filtres + tri AZ/123 */}
      <div className="flex items-center gap-1.5">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={t('Rechercher…', 'Search…')}
          size="sm"
          className="min-w-0 flex-1"
        />

        <button
          type="button"
          onClick={() => setMuscleStripOpen((v) => !v)}
          aria-label={t('Filtres anatomiques', 'Muscle filters')}
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors',
            muscleStripOpen
              ? 'border-outline bg-on-surface/15 text-on-surface'
              : 'border-outline-variant/50 bg-surface-container text-on-surface-variant',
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
              ? 'border-outline bg-on-surface/15 text-on-surface'
              : 'border-outline-variant/50 bg-surface-container text-on-surface-variant',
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
          className="flex h-9 shrink-0 items-center gap-1 rounded-full border border-outline-variant/50 bg-surface-container px-2.5 text-label-small font-semibold"
        >
          <ArrowDownAZ
            className={cn(
              'h-3.5 w-3.5',
              sortMode === 'alpha' ? 'text-on-surface' : 'text-outline-variant',
            )}
          />
          <ListOrdered
            className={cn(
              'h-3.5 w-3.5',
              sortMode === 'most-used' ? 'text-on-surface' : 'text-outline-variant',
            )}
          />
        </button>
      </div>

      {/* Panneau filtres source / matériel */}
      {filtersOpen && (
        <BentoBox span={2} className="space-y-2.5 p-3 text-body-small">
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
              <Chip
                size="sm"
                selected={sourceFilter === opt.value}
                key={opt.value}
                onClick={() => setSourceFilter(opt.value)}
              >
                {opt.label}
              </Chip>
            ))}
          </div>

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={cn(
                'shrink-0 rounded-full border px-2.5 py-1 font-medium',
                categoryFilter === 'all'
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-outline-variant/50 bg-surface-container-lowest/40 text-on-surface-variant',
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
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-outline-variant/50 bg-surface-container-lowest/40 text-on-surface-variant',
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
                      ? 'border-outline bg-on-surface/[0.08]'
                      : 'border-outline-variant/50 bg-surface-container-lowest/40 hover:border-outline',
                  )}
                >
                  <StrengthLogBodySvg
                    side={tile.side}
                    viewBox={tile.viewBox}
                    selectedMuscle={null}
                    onSelectMuscle={() => {}}
                    getMuscleFill={(m) =>
                      tile.muscles.includes(m) ? '#f06c64' : themeColor('outline-variant')
                    }
                    className="h-[62px] w-full"
                  />
                  <span
                    className={cn(
                      'mt-1 truncate text-[10px] font-medium',
                      active ? 'text-on-surface' : 'text-on-surface-variant',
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
          className="space-y-2 p-6 text-center text-body-small text-outline"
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
                className="font-semibold text-on-surface-variant"
              >
                {t('Réinitialiser les filtres', 'Reset filters')}
              </button>
            )}
            <button
              type="button"
              onClick={() => openCreate()}
              className="font-semibold text-on-surface"
            >
              {t('+ Créer un exercice', '+ Create an exercise')}
            </button>
          </div>
        </BentoBox>
      ) : (
        <BentoBox span={2} className="divide-y divide-outline-variant/50 p-0">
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
                        ? 'bg-on-surface/15 text-on-surface'
                        : 'bg-on-surface/[0.06] text-on-surface-variant',
                    )}
                  >
                    <Dumbbell className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-body-medium font-semibold text-on-surface">
                        {ex.name}
                      </p>
                      {ex.isCustom && (
                        <span className="shrink-0 rounded-full bg-on-surface/[0.08] px-1.5 py-0.5 text-[9px] font-medium text-on-surface-variant">
                          {t('Perso', 'Custom')}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-label-small text-outline tabular-nums">
                      <span className="font-semibold text-on-surface-variant">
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
                  <IconButton
                    variant="standard"
                    size="sm"
                    icon={HelpCircle}
                    label={t(`Infos ${ex.name}`, `Info ${ex.name}`)}
                    onClick={() =>
                      setInspectTarget({ exerciseId: ex.id, tab: 'about' })
                    }
                  />
                  <IconButton
                    variant="standard"
                    size="sm"
                    icon={MoreVertical}
                    label={t(`Options ${ex.name}`, `Options for ${ex.name}`)}
                    onClick={() => setMenuExercise(ex)}
                  />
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-surface-container-lowest/75 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bento-surface w-full max-w-md divide-y divide-outline-variant/50 overflow-hidden rounded-[24px]"
          >
            <div className="px-4 py-3">
              <p className="text-body-medium font-bold text-on-surface">{menuExercise.name}</p>
              <p className="text-body-small text-outline">
                {menuExercise.primaryMuscles
                  .map((m) => getMuscleLabel(m, lang))
                  .join(', ')}
              </p>
            </div>
            <MenuItem
              icon={Trophy}
              onClick={() => {
                const ex = menuExercise
                setMenuExercise(null)
                setInspectTarget({ exerciseId: ex.id, tab: 'records' })
              }}
            >
              {t('Records & statistiques', 'Records & stats')}
            </MenuItem>
            <MenuItem
              icon={History}
              onClick={() => {
                const ex = menuExercise
                setMenuExercise(null)
                setInspectTarget({ exerciseId: ex.id, tab: 'history' })
              }}
            >
              {t('Historique complet', 'Full history')}
            </MenuItem>
            {menuExercise.isCustom ? (
              <>
                <MenuItem
                  icon={Pencil}
                  onClick={() => {
                    const ex = menuExercise
                    setMenuExercise(null)
                    openEdit(ex)
                  }}
                >
                  {t("Modifier l'exercice", 'Edit exercise')}
                </MenuItem>
                <MenuItem
                  destructive
                  icon={Trash2}
                  onClick={() => {
                    const ex = menuExercise
                    setMenuExercise(null)
                    deleteCustomExercise(ex.id)
                    toast.success(t('Exercice supprimé', 'Exercise deleted'))
                  }}
                >
                  {t('Supprimer', 'Delete')}
                </MenuItem>
              </>
            ) : (
              <MenuItem
                icon={Copy}
                onClick={() => {
                  const ex = menuExercise
                  setMenuExercise(null)
                  openCreate(ex)
                }}
              >
                {t('Dupliquer en exercice personnalisé', 'Duplicate as custom exercise')}
              </MenuItem>
            )}
          </div>
        </div>
      )}

      {/* Tiroir Création / Édition Exercice */}
      <Sheet open={editorOpen} onOpenChange={setEditorOpen} maxHeight="min(92dvh,calc(100% - 3.25rem))">
        <SheetHeader
          title={editing ? t("Modifier l'exercice", 'Edit exercise') : t('Nouvel exercice', 'New exercise')}
          description={t('Définir nom, catégorie et muscles sollicités', 'Set name, category and muscles worked')}
        />

        <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto pb-4 text-body-small">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('Nom (ex: Belt Squat, Pendulum Squat…)', 'Name (e.g. Belt Squat, Pendulum Squat…)')}
            className="w-full rounded-2xl border border-outline-variant/50 bg-surface-container-lowest/45 px-3.5 py-3 text-body-medium font-semibold text-on-surface outline-none"
          />

          <div className="space-y-1.5">
            <p className="font-semibold text-on-surface-variant">{t('Équipement', 'Equipment')}</p>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {CATEGORIES.map((c) => (
                <Chip
                  selected={category === c.value}
                  key={c.value}
                  onClick={() => setCategory(c.value)}
                >
                  {isEn ? c.labelEn : c.label}
                </Chip>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="font-semibold text-on-surface-variant">{t('Mouvement', 'Movement')}</p>
            <div className="grid grid-cols-4 gap-1.5">
              {PATTERNS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPattern(p.value)}
                  className={cn(
                    'rounded-full border py-1.5 font-medium',
                    pattern === p.value
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-outline-variant/50 bg-surface-container-lowest/40 text-on-surface-variant',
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

            <div className="grid grid-cols-2 items-center gap-2 rounded-[20px] border border-outline-variant/50 bg-surface-container-high px-3 py-3">
              <StrengthLogBodySvg
                side="front"
                getMuscleFill={(m) =>
                  primaryMuscles.includes(m)
                    ? '#df423a'
                    : secondaryMuscles.includes(m)
                      ? '#f2b8b5'
                      : themeColor('outline-variant')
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
                      : themeColor('outline-variant')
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
                      'rounded-full border px-2.5 py-1 text-label-small font-medium',
                      isPrimary
                        ? 'border-error bg-error/25 text-error'
                        : isSecondary
                          ? 'border-error/50 bg-error/15 text-on-surface'
                          : 'border-outline-variant/50 bg-surface-container-lowest/40 text-on-surface-variant',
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
          <Button
            size="md"
            fullWidth
            onClick={handleSave}
          >
            {editing ? t('Enregistrer', 'Save') : t("Créer l'exercice", 'Create exercise')}
          </Button>
        </div>
      </Sheet>
    </div>
  )
}
