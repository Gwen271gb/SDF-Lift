import { useEffect, useMemo, useState } from 'react'
import {
  Check,
  Heart,
  Link2,
  Unlink,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Drawer } from 'vaul'
import { AppDrawerPortal } from '@/components/layout/AppDrawerPortal'
import { SortableList } from '@/components/ui/SortableList'
import {
  getAllExercises,
  getExerciseById,
  getMuscleLabel,
  matchesExerciseQuery,
} from '@/data/exerciseCatalog'
import { getWorkoutColor, WORKOUT_COLORS } from '@/data/workoutColors'
import { useI18n } from '@/lib/i18n'
import { supersetColor } from '@/components/workout/SupersetGroup'
import {
  getGroupPosition,
  groupSupersetBlocks,
  linkWithNext,
  supersetMapFromItems,
  templateSupersetItems,
  unlinkAt,
} from '@/lib/superset'
import { useAppData } from '@/store/AppDataContext'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { cn } from '@/lib/utils'
import type {
  MovementPattern,
  ProgressiveOverloadRule,
  WorkoutColorToken,
  WorkoutTemplate,
} from '@/types/workout'

interface WorkoutBuilderDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingTemplate?: WorkoutTemplate | null
  onCreatedAndStart?: (template: WorkoutTemplate) => void
}

type FilterPattern = 'all' | MovementPattern

const PATTERN_FILTERS: Array<{ value: FilterPattern; label: string; labelEn: string }> = [
  { value: 'all', label: 'Tous', labelEn: 'All' },
  { value: 'push', label: 'Poussée', labelEn: 'Push' },
  { value: 'pull', label: 'Tirage', labelEn: 'Pull' },
  { value: 'legs', label: 'Jambes', labelEn: 'Legs' },
  { value: 'core', label: 'Tronc', labelEn: 'Core' },
]

export function WorkoutBuilderDrawer({
  open,
  onOpenChange,
  editingTemplate,
  onCreatedAndStart,
}: WorkoutBuilderDrawerProps) {
  const {
    createTemplate,
    updateTemplate,
    deleteTemplate,
    customExercises,
    settings,
  } = useAppData()

  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [colorId, setColorId] = useState<WorkoutColorToken>('cyan')
  const [colorPickerOpen, setColorPickerOpen] = useState(false)
  const [favorite, setFavorite] = useState(true)
  const [exerciseIds, setExerciseIds] = useState<string[]>([])
  const [targetSets, setTargetSets] = useState<Record<string, number>>({})
  const [overloadByEx, setOverloadByEx] = useState<
    Record<string, ProgressiveOverloadRule>
  >({})
  const [supersetByEx, setSupersetByEx] = useState<Record<string, string>>({})
  const [overloadOpenExId, setOverloadOpenExId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [patternFilter, setPatternFilter] = useState<FilterPattern>('all')

  useEffect(() => {
    if (!open) return
    if (editingTemplate) {
      setName(editingTemplate.name)
      setNotes(editingTemplate.notes ?? '')
      setColorId(editingTemplate.colorId)
      setFavorite(editingTemplate.favorite)
      setExerciseIds(editingTemplate.exerciseIds)
      setTargetSets(editingTemplate.targetSetsPerExercise ?? {})
      setOverloadByEx(editingTemplate.overloadByExercise ?? {})
      setSupersetByEx(editingTemplate.supersetByExercise ?? {})
    } else {
      setName('')
      setNotes('')
      setColorId('cyan')
      setFavorite(true)
      setExerciseIds([])
      setTargetSets({})
      setOverloadByEx({})
      setSupersetByEx({})
    }
    setColorPickerOpen(false)
    setOverloadOpenExId(null)
    setSearch('')
    setPatternFilter('all')
  }, [open, editingTemplate])

  const selectedColor = getWorkoutColor(colorId)

  const { lang, t, isEn } = useI18n()
  const filteredCatalog = useMemo(() => {
    return getAllExercises().filter((ex) => {
      if (patternFilter !== 'all' && ex.pattern !== patternFilter) return false
      return matchesExerciseQuery(ex, search)
    })
  }, [search, patternFilter, customExercises, lang])

  const toggleExercise = (id: string) => {
    setExerciseIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id)
      }
      setTargetSets((ts) => ({ ...ts, [id]: ts[id] ?? 3 }))
      return [...prev, id]
    })
  }

  const supersetItems = useMemo(
    () => templateSupersetItems(exerciseIds, supersetByEx),
    [exerciseIds, supersetByEx],
  )
  const supersetOrdinals = useMemo(() => {
    const m = new Map<string, number>()
    for (const b of groupSupersetBlocks(supersetItems)) {
      if (b.supersetId) m.set(b.supersetId, b.ordinal)
    }
    return m
  }, [supersetItems])
  const linkAt = (idx: number) =>
    setSupersetByEx(supersetMapFromItems(linkWithNext(supersetItems, idx)) ?? {})
  const unlinkExerciseAt = (idx: number) =>
    setSupersetByEx(supersetMapFromItems(unlinkAt(supersetItems, idx)) ?? {})

  const adjustSets = (exId: string, delta: number) => {
    setTargetSets((prev) => {
      const cur = prev[exId] ?? 3
      const next = Math.max(1, Math.min(10, cur + delta))
      return { ...prev, [exId]: next }
    })
  }

  const saveWorkout = (andLaunch: boolean) => {
    if (!name.trim()) {
      toast.error(t('Donne un nom à ton workout', 'Give your workout a name'))
      return
    }
    if (exerciseIds.length === 0) {
      toast.error(t('Ajoute au moins un exercice', 'Add at least one exercise'))
      return
    }

    if (editingTemplate) {
      updateTemplate(editingTemplate.id, {
        name,
        notes: notes.trim() || undefined,
        colorId,
        favorite,
        exerciseIds,
        targetSetsPerExercise: targetSets,
        overloadByExercise: overloadByEx,
        supersetByExercise: supersetMapFromItems(supersetItems),
      })
      toast.success(t(`Modèle « ${name.trim()} » mis à jour`, `Template "${name.trim()}" updated`))
      onOpenChange(false)
      return
    }

    const created = createTemplate({
      name,
      notes: notes.trim() || undefined,
      colorId,
      favorite,
      exerciseIds,
      targetSetsPerExercise: targetSets,
      overloadByExercise: overloadByEx,
      supersetByExercise: supersetMapFromItems(supersetItems),
    })
    toast.success(t(`Workout « ${created.name} » créé`, `Workout "${created.name}" created`))
    onOpenChange(false)
    if (andLaunch && onCreatedAndStart) {
      onCreatedAndStart(created)
    }
  }

  const handleDelete = () => {
    if (!editingTemplate) return
    deleteTemplate(editingTemplate.id)
    toast.success(t(`Modèle « ${editingTemplate.name} » supprimé`, `Template "${editingTemplate.name}" deleted`))
    onOpenChange(false)
  }

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <AppDrawerPortal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-black/80 backdrop-blur-xs" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[min(92dvh,calc(100%-3.25rem))] max-w-md flex-col rounded-t-[30px] border-t border-white/10 bg-[#0d0d10] outline-none">
          {/* Poignée */}
          <div className="shrink-0 pt-3 pb-2">
            <div className="mx-auto h-1.5 w-11 rounded-full bg-white/20" />
          </div>

          {/* En-tête */}
          <div className="flex items-center justify-between border-b border-white/[0.06] px-4 pb-3">
            <Drawer.Title className="text-[18px] font-bold text-white">
              {editingTemplate ? t('Modifier le workout', 'Edit workout') : t('Nouveau workout', 'New workout')}
            </Drawer.Title>
            <Drawer.Description className="sr-only">
              {t('Configurer le nom, la couleur et les exercices du modèle', 'Set the name, color and exercises of the template')}
            </Drawer.Description>
            <div className="flex items-center gap-1.5">
              {editingTemplate && (
                <button
                  type="button"
                  onClick={handleDelete}
                  aria-label={t('Supprimer le modèle', 'Delete template')}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-rose-500/20 bg-rose-500/10 text-rose-400 active:scale-90"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label={t('Fermer', 'Close')}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.06] text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Corps scrollable */}
          <div className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-4 py-4">
            {/* Bloc Nom + Couleur carrée (fidèle à pasted-image-16-52-38) + Description */}
            <div className="bento-surface space-y-3 rounded-[22px] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">{t('Nom', 'Name')}</span>
                <button
                  type="button"
                  onClick={() => setFavorite((f) => !f)}
                  aria-label={t('Marquer comme favori', 'Mark as favorite')}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.05] text-zinc-400 active:scale-90"
                >
                  <Heart
                    className={cn(
                      'h-4 w-4',
                      favorite && 'fill-white text-white',
                    )}
                  />
                </button>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setColorPickerOpen((v) => !v)}
                  aria-label={t('Choisir la couleur du workout', 'Choose workout color')}
                  className="h-10 w-10 shrink-0 rounded-xl border border-white/15 shadow-sm transition-transform active:scale-90"
                  style={{ backgroundColor: selectedColor.hex }}
                />
                <div className="flex flex-1 items-center rounded-2xl bg-black/55 px-3 py-2.5 ring-1 ring-white/[0.06]">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('Nom du workout (ex: Séance A)', 'Workout name (e.g. Workout A)')}
                    className="w-full bg-transparent text-[15px] font-medium text-white placeholder:text-zinc-500 outline-none"
                  />
                  {name && (
                    <button
                      type="button"
                      onClick={() => setName('')}
                      aria-label={t('Effacer le nom', 'Clear name')}
                      className="ml-1.5 text-zinc-500 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {colorPickerOpen && (
                <div className="space-y-1.5 rounded-2xl bg-black/45 p-2.5 ring-1 ring-white/[0.06]">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span>{t('Couleur choisie :', 'Selected color:')} {selectedColor.defaultTag}</span>
                    <span>
                      {isEn
                        ? `${exerciseIds.length} ex.`
                        : `${exerciseIds.length} exo${exerciseIds.length > 1 ? 's' : ''}`}
                    </span>
                  </div>
                  <div className="grid grid-cols-8 gap-1.5">
                    {WORKOUT_COLORS.map((c) => {
                      const active = c.id === colorId
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setColorId(c.id)
                            setColorPickerOpen(false)
                          }}
                          title={getWorkoutColor(c.id).defaultTag}
                          aria-label={getWorkoutColor(c.id).defaultTag}
                          className={cn(
                            'flex h-8 w-full items-center justify-center rounded-lg border transition-transform active:scale-90',
                            active
                              ? 'scale-105 border-white ring-2 ring-white/30'
                              : 'border-white/10 opacity-80 hover:opacity-100',
                          )}
                          style={{ backgroundColor: c.hex }}
                        >
                          {active && (
                            <Check className="h-3.5 w-3.5 text-black" strokeWidth={3} />
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <span className="text-xs font-medium text-zinc-400">
                  {t('Description du workout', 'Workout description')}
                </span>
                <div className="flex items-start rounded-2xl bg-black/55 px-3 py-2.5 ring-1 ring-white/[0.06]">
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={t('Description / consignes (optionnel)…', 'Description / instructions (optional)…')}
                    className="w-full resize-none bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none"
                  />
                  {notes && (
                    <button
                      type="button"
                      onClick={() => setNotes('')}
                      aria-label={t('Effacer la description', 'Clear description')}
                      className="ml-1.5 text-zinc-500 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Exercices sélectionnés (Drag & Drop @dnd-kit + surcharge progressive) */}
            {exerciseIds.length > 0 && (
              <section className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {t('Ordre (glisser) & séries', 'Order (drag) & sets')} ({exerciseIds.length})
                </p>
                <SortableList
                  items={exerciseIds.map((id) => ({ id }))}
                  onReorder={setExerciseIds}
                  className="space-y-1.5"
                  renderItem={({ id: exId }, idx, dragHandle) => {
                    const def = getExerciseById(exId)
                    if (!def) return null
                    const setsCount = targetSets[exId] ?? 3
                    const rule = overloadByEx[exId] ?? settings.defaultOverload
                    const overloadOpen = overloadOpenExId === exId
                    const ssId = supersetItems[idx]?.supersetId
                    const pos = getGroupPosition(supersetItems, idx)
                    const ssColor = ssId
                      ? supersetColor(supersetOrdinals.get(ssId) ?? 0)
                      : undefined

                    return (
                      <div
                        className={cn(
                          'bento-surface space-y-2 rounded-2xl px-2.5 py-2.5',
                          ssId && 'border-l-[3px]',
                        )}
                        style={ssColor ? { borderLeftColor: ssColor } : undefined}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          {dragHandle}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-medium text-white">
                              {idx + 1}. {def.name}
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              {def.primaryMuscles
                                .map((m) => getMuscleLabel(m, lang))
                                .join(', ')}
                            </p>
                          </div>

                          <div className="flex items-center gap-1">
                            <div className="flex items-center rounded-full border border-white/[0.08] bg-black/50 px-1.5 py-0.5 text-xs">
                              <button
                                type="button"
                                onClick={() => adjustSets(exId, -1)}
                                className="px-1.5 text-zinc-400 hover:text-white"
                              >
                                -
                              </button>
                              <span className="min-w-[34px] text-center font-semibold text-white tabular-nums">
                                {setsCount} {t('s.', 'sets')}
                              </span>
                              <button
                                type="button"
                                onClick={() => adjustSets(exId, 1)}
                                className="px-1.5 text-zinc-400 hover:text-white"
                              >
                                +
                              </button>
                            </div>
                            {idx < exerciseIds.length - 1 &&
                              pos !== 'first' &&
                              pos !== 'middle' && (
                                <button
                                  type="button"
                                  onClick={() => linkAt(idx)}
                                  aria-label={t('Lier avec le suivant (superset)', 'Link with next (superset)')}
                                  className="rounded-full p-1.5 text-zinc-500 hover:text-white"
                                >
                                  <Link2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            {ssId && (
                              <button
                                type="button"
                                onClick={() => unlinkExerciseAt(idx)}
                                aria-label={t('Retirer du superset', 'Remove from superset')}
                                className="rounded-full p-1.5"
                                style={{ color: ssColor }}
                              >
                                <Unlink className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setOverloadOpenExId(overloadOpen ? null : exId)
                              }
                              aria-label={t('Surcharge progressive', 'Progressive overload')}
                              className={cn(
                                'rounded-full p-1.5',
                                rule.enabled
                                  ? 'text-emerald-400'
                                  : 'text-zinc-500',
                              )}
                            >
                              <TrendingUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleExercise(exId)}
                              className="p-1 text-rose-400/80 hover:text-rose-400"
                              aria-label={t('Retirer', 'Remove')}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {overloadOpen && (
                          <div className="grid grid-cols-3 items-center gap-2 border-t border-white/[0.06] pt-2 text-[11px]">
                            <div className="flex items-center gap-1.5 text-zinc-300">
                              <ToggleSwitch
                                checked={rule.enabled}
                                ariaLabel="Overload"
                                onChange={(enabled) =>
                                  setOverloadByEx((prev) => ({
                                    ...prev,
                                    [exId]: {
                                      ...rule,
                                      enabled,
                                    },
                                  }))
                                }
                              />
                              <span>Overload</span>
                            </div>
                            <label className="flex items-center justify-between text-zinc-400">
                              <span>+kg</span>
                              <input
                                type="number"
                                step="0.5"
                                value={rule.weightStepKg}
                                onChange={(e) =>
                                  setOverloadByEx((prev) => ({
                                    ...prev,
                                    [exId]: {
                                      ...rule,
                                      weightStepKg:
                                        parseFloat(e.target.value) || 2.5,
                                    },
                                  }))
                                }
                                className="w-11 rounded bg-black/50 px-1 py-0.5 text-right text-white"
                              />
                            </label>
                            <label className="flex items-center justify-between text-zinc-400">
                              <span>Reps</span>
                              <input
                                type="number"
                                value={rule.targetReps}
                                onChange={(e) =>
                                  setOverloadByEx((prev) => ({
                                    ...prev,
                                    [exId]: {
                                      ...rule,
                                      targetReps:
                                        parseInt(e.target.value, 10) || 10,
                                    },
                                  }))
                                }
                                className="w-10 rounded bg-black/50 px-1 py-0.5 text-right text-white"
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    )
                  }}
                />
              </section>
            )}

            {/* Catalogue d'exercices */}
            <section className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {t('Ajouter des exercices', 'Add exercises')}
              </p>
              <div className="bento-surface flex items-center gap-2 rounded-full px-3.5 py-2">
                <Search className="h-4 w-4 text-zinc-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('Rechercher exercice ou muscle…', 'Search exercise or muscle…')}
                  className="w-full bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="text-zinc-500 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                {PATTERN_FILTERS.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setPatternFilter(f.value)}
                    className={cn(
                      'shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium transition-colors',
                      patternFilter === f.value
                        ? 'border-white bg-white text-black'
                        : 'border-white/[0.08] bg-black/40 text-zinc-400 hover:text-white',
                    )}
                  >
                    {isEn ? f.labelEn : f.label}
                  </button>
                ))}
              </div>

              <div className="bento-surface divide-y divide-white/[0.06] overflow-hidden rounded-[20px]">
                {filteredCatalog.map((ex) => {
                  const selected = exerciseIds.includes(ex.id)
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => toggleExercise(ex.id)}
                      className={cn(
                        'flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors active:bg-white/[0.04]',
                        selected && 'bg-white/[0.06]',
                      )}
                    >
                      <div className="min-w-0 pr-2">
                        <p className="truncate text-[13px] font-medium text-white">
                          {ex.name}
                        </p>
                        <p className="truncate text-[11px] text-zinc-500">
                          {ex.primaryMuscles
                            .map((m) => getMuscleLabel(m, lang))
                            .join(', ')}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
                          selected
                            ? 'bg-white text-black'
                            : 'bg-white/[0.08] text-zinc-300',
                        )}
                      >
                        {selected ? (
                          <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
                        ) : (
                          <Plus className="h-3.5 w-3.5" />
                        )}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>
          </div>

          {/* Barre d'action fixe */}
          <div className="shrink-0 border-t border-white/[0.06] bg-[#0d0d10]/95 px-4 pt-3 pb-safe">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => saveWorkout(false)}
                className="flex h-12 flex-1 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-sm font-semibold text-white active:scale-[0.98]"
              >
                {editingTemplate ? t('Enregistrer', 'Save') : t('Sauvegarder', 'Save')}
              </button>
              {!editingTemplate && (
                <button
                  type="button"
                  onClick={() => saveWorkout(true)}
                  className="flex h-12 flex-1 items-center justify-center rounded-full bg-white text-sm font-semibold text-black shadow-[0_8px_24px_rgba(255,255,255,0.12)] active:scale-[0.98]"
                >
                  {t('Créer & lancer', 'Create & start')}
                </button>
              )}
            </div>
          </div>
        </Drawer.Content>
      </AppDrawerPortal>
    </Drawer.Root>
  )
}
