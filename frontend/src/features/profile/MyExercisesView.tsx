import { useMemo, useState } from 'react'
import { muscleHeat } from '@/theme/dataColors'
import {
  ArrowDownAZ,
  Copy,
  Dumbbell,
  HelpCircle,
  History,
  ListOrdered,
  MoreVertical,
  Pencil,
  PersonStanding,
  Plus,
  RotateCcw,
  SearchX,
  SlidersHorizontal,
  Trash2,
  Trophy,
} from 'lucide-react'
import { toast } from 'sonner'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import {
  getAllExercises,
  getMuscleLabel,
  matchesExerciseQuery,
  MUSCLE_LABELS_FR,
} from '@/data/exerciseCatalog'
import { useI18n } from '@/lib/i18n'
import { GrowingList } from '@/lib/growingList'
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
import { ActionItem, ActionSheet } from '@/components/ui/ActionSheet'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { ListItem } from '@/components/ui/ListItem'
import { MaterialShape } from '@/components/ui/MaterialShape'
import { SelectableTile } from '@/components/ui/SelectableTile'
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

        <IconButton
          variant="surface"
          icon={PersonStanding}
          label={t('Filtres anatomiques', 'Muscle filters')}
          selected={muscleStripOpen || selectedMuscleTile !== null}
          onClick={() => setMuscleStripOpen((v) => !v)}
        />
        <IconButton
          variant="surface"
          icon={SlidersHorizontal}
          label={t('Filtrer par source ou matériel', 'Filter by source or equipment')}
          selected={filtersOpen || sourceFilter !== 'all' || categoryFilter !== 'all'}
          onClick={() => setFiltersOpen((v) => !v)}
        />
        <IconButton
          variant="surface"
          icon={sortMode === 'alpha' ? ArrowDownAZ : ListOrdered}
          label={
            sortMode === 'alpha'
              ? t('Tri : alphabétique (toucher pour fréquence)', 'Sort: A-Z (tap for frequency)')
              : t('Tri : les plus utilisés (toucher pour A-Z)', 'Sort: most used (tap for A-Z)')
          }
          onClick={() => setSortMode((m) => (m === 'most-used' ? 'alpha' : 'most-used'))}
        />
      </div>

      {/* Panneau filtres source / matériel */}
      {filtersOpen && (
        <div className="space-y-3 rounded-m3-extra-large bg-surface-container p-4">
          <SegmentedControl
            layoutId="exercises-source"
            value={sourceFilter}
            onChange={setSourceFilter}
            options={[
              { value: 'all', label: t('Tous', 'All') },
              {
                value: 'custom',
                label: t(`Créés par vous (${customExercises.length})`, `Yours (${customExercises.length})`),
              },
            ]}
          />
          <div className="-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4">
            <Chip selected={categoryFilter === 'all'} onClick={() => setCategoryFilter('all')}>
              {t('Tout matériel', 'All equipment')}
            </Chip>
            {CATEGORIES.map((c) => (
              <Chip
                key={c.value}
                selected={categoryFilter === c.value}
                onClick={() => setCategoryFilter(c.value)}
              >
                {isEn ? c.labelEn : c.label}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {/* Bandeau horizontal de filtres musculaires anatomiques */}
      {muscleStripOpen && (
        <div className="-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4">
          {MUSCLE_FILTER_TILES.map((tile) => (
            <SelectableTile
              key={tile.id}
              selected={selectedMuscleTile === tile.id}
              onClick={() => setSelectedMuscleTile((cur) => (cur === tile.id ? null : tile.id))}
              label={isEn ? tile.labelEn : tile.label}
              media={
                <StrengthLogBodySvg
                  side={tile.side}
                  viewBox={tile.viewBox}
                  selectedMuscle={null}
                  onSelectMuscle={() => {}}
                  getMuscleFill={(m) =>
                    tile.muscles.includes(m) ? muscleHeat(3) : themeColor('outline-variant')
                  }
                  className="pointer-events-none h-[62px] w-full"
                />
              }
            />
          ))}
        </div>
      )}

      {/* Liste des exercices */}
      {list.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={t('Aucun exercice trouvé', 'No exercise found')}
          description={t('Aucun exercice ne correspond aux filtres actifs.', 'No exercises match the active filters.')}
          actions={
            <>
              {(selectedMuscleTile || sourceFilter !== 'all' || categoryFilter !== 'all' || search) && (
                <Button
                  variant="tonal"
                  icon={RotateCcw}
                  onClick={() => {
                    setSelectedMuscleTile(null)
                    setSourceFilter('all')
                    setCategoryFilter('all')
                    setSearch('')
                  }}
                >
                  {t('Réinitialiser', 'Reset')}
                </Button>
              )}
              <Button icon={Plus} onClick={() => openCreate()}>
                {t('Créer un exercice', 'Create an exercise')}
              </Button>
            </>
          }
        />
      ) : (
        <div className="m3-list">
          <GrowingList items={list} render={(ex) => {
            const loggedCount = usageMap.get(ex.id) ?? 0
            return (
              <ListItem
                key={ex.id}
                onClick={() => setInspectTarget({ exerciseId: ex.id, tab: 'records' })}
                leading={
                  <MaterialShape
                    shape={ex.isCustom ? 'cookie4' : 'circle'}
                    fill={ex.isCustom ? 'fill-tertiary-container' : 'fill-secondary-container'}
                    className={cn(
                      'h-10 w-10',
                      ex.isCustom ? 'text-on-tertiary-container' : 'text-on-secondary-container',
                    )}
                  >
                    <Dumbbell className="h-5 w-5" />
                  </MaterialShape>
                }
                headline={
                  <span className="flex items-center gap-2">
                    <span className="truncate">{ex.name}</span>
                    {ex.isCustom && <Badge tone="tertiary">{t('Perso', 'Custom')}</Badge>}
                  </span>
                }
                supporting={
                  <span className="block truncate tabular-nums">
                    {loggedCount}{' '}
                    {t(`séance${loggedCount > 1 ? 's' : ''}`, `session${loggedCount !== 1 ? 's' : ''}`)} ·{' '}
                    {ex.primaryMuscles.map((m) => getMuscleLabel(m, lang)).join(', ')}
                  </span>
                }
                trailing={
                  <>
                    <IconButton
                      variant="standard"
                      icon={HelpCircle}
                      label={t(`Infos ${ex.name}`, `Info ${ex.name}`)}
                      onClick={() => setInspectTarget({ exerciseId: ex.id, tab: 'about' })}
                    />
                    <IconButton
                      variant="standard"
                      icon={MoreVertical}
                      label={t(`Options ${ex.name}`, `Options for ${ex.name}`)}
                      onClick={() => setMenuExercise(ex)}
                    />
                  </>
                }
              />
            )
          }} />
        </div>
      )}

      {/* Menu contextuel d'un exercice ⋮ */}
      <ActionSheet
        open={menuExercise !== null}
        onOpenChange={(open) => !open && setMenuExercise(null)}
        title={menuExercise?.name ?? ''}
        description={menuExercise?.primaryMuscles.map((m) => getMuscleLabel(m, lang)).join(', ')}
      >
        <ActionItem
          icon={Trophy}
          shape="sunny"
          tone="tertiary"
          label={t('Records & statistiques', 'Records & stats')}
          onClick={() => {
            const ex = menuExercise
            setMenuExercise(null)
            if (ex) setInspectTarget({ exerciseId: ex.id, tab: 'records' })
          }}
        />
        <ActionItem
          icon={History}
          label={t('Historique complet', 'Full history')}
          onClick={() => {
            const ex = menuExercise
            setMenuExercise(null)
            if (ex) setInspectTarget({ exerciseId: ex.id, tab: 'history' })
          }}
        />
        {menuExercise?.isCustom ? (
          <>
            <ActionItem
              icon={Pencil}
              label={t("Modifier l'exercice", 'Edit exercise')}
              onClick={() => {
                const ex = menuExercise
                setMenuExercise(null)
                if (ex) openEdit(ex)
              }}
            />
            <ActionItem
              destructive
              icon={Trash2}
              label={t('Supprimer', 'Delete')}
              onClick={() => {
                const ex = menuExercise
                setMenuExercise(null)
                if (ex) {
                  deleteCustomExercise(ex.id)
                  toast.success(t('Exercice supprimé', 'Exercise deleted'))
                }
              }}
            />
          </>
        ) : (
          <ActionItem
            icon={Copy}
            label={t('Dupliquer en exercice personnalisé', 'Duplicate as custom exercise')}
            description={t('Crée ta propre version modifiable', 'Creates your own editable version')}
            onClick={() => {
              const ex = menuExercise
              setMenuExercise(null)
              if (ex) openCreate(ex)
            }}
          />
        )}
      </ActionSheet>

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
            aria-label={t("Nom de l'exercice", 'Exercise name')}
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
                    ? muscleHeat(4)
                    : secondaryMuscles.includes(m)
                      ? muscleHeat(1)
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
                    ? muscleHeat(4)
                    : secondaryMuscles.includes(m)
                      ? muscleHeat(1)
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
