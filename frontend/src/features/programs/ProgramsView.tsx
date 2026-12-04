import { useState } from 'react'
import {
  ArrowUpDown,
  ChevronDown,
  Copy,
  FolderPlus,
  Heart,
  MoreVertical,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Drawer } from 'vaul'
import { AppDrawerPortal } from '@/components/layout/AppDrawerPortal'
import { BentoBox } from '@/components/ui/BentoBox'
import { SortableList } from '@/components/ui/SortableList'
import { getExerciseById, getMuscleLabel } from '@/data/exerciseCatalog'
import { getWorkoutColorHex, WORKOUT_COLORS } from '@/data/workoutColors'
import { useI18n } from '@/lib/i18n'
import { useAppData } from '@/store/AppDataContext'
import { cn } from '@/lib/utils'
import type { WorkoutColorToken, WorkoutTemplate } from '@/types/workout'

interface ProgramsViewProps {
  onStartTemplate: (tpl: WorkoutTemplate) => void
  onCreateTemplate: () => void
  onEditTemplate: (tpl: WorkoutTemplate) => void
}

function formatTemplateSummary(
  tpl: WorkoutTemplate,
  lang: 'fr' | 'en',
): string {
  const muscles = new Set<string>()
  for (const id of tpl.exerciseIds) {
    const def = getExerciseById(id)
    if (!def) continue
    for (const m of def.primaryMuscles) {
      muscles.add(getMuscleLabel(m, lang))
      if (muscles.size >= 3) break
    }
    if (muscles.size >= 3) break
  }
  const muscleLabel = Array.from(muscles).join(', ')
  const exWord =
    lang === 'en'
      ? `exercise${tpl.exerciseIds.length !== 1 ? 's' : ''}`
      : `exo${tpl.exerciseIds.length > 1 ? 's' : ''}`
  return muscleLabel
    ? `${muscleLabel} · ${tpl.exerciseIds.length} ${exWord}`
    : `${tpl.exerciseIds.length} ${exWord}`
}

export function ProgramsView({
  onStartTemplate,
  onCreateTemplate,
  onEditTemplate,
}: ProgramsViewProps) {
  const {
    templates,
    programFolders,
    toggleFavoriteTemplate,
    duplicateTemplate,
    deleteTemplate,
    reorderTemplates,
    createProgramFolder,
    updateProgramFolder,
    deleteProgramFolder,
  } = useAppData()
  const { t, lang } = useI18n()

  const [reorderMode, setReorderMode] = useState(false)
  const [programsOpen, setProgramsOpen] = useState(programFolders.length > 0)
  const [menuTemplate, setMenuTemplate] = useState<WorkoutTemplate | null>(null)
  const [createMenuOpen, setCreateMenuOpen] = useState(false)
  const [folderModalOpen, setFolderModalOpen] = useState(false)
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null)
  const [folderName, setFolderName] = useState('')
  const [folderFreq, setFolderFreq] = useState('4 jours / sem')
  const [folderWeeks, setFolderWeeks] = useState(6)
  const [folderColor, setFolderColor] = useState<WorkoutColorToken>('indigo')
  const [folderTplIds, setFolderTplIds] = useState<string[]>([])
  const [openedFolderId, setOpenedFolderId] = useState<string | null>(null)

  const openedFolder = openedFolderId
    ? programFolders.find((p) => p.id === openedFolderId) ?? null
    : null

  const openCreateFolderModal = () => {
    setEditingFolderId(null)
    setFolderName('')
    setFolderFreq(t('4 jours / sem', '4 days / wk'))
    setFolderWeeks(6)
    setFolderColor('indigo')
    setFolderTplIds([])
    setFolderModalOpen(true)
  }

  const openEditFolderModal = (folder: (typeof programFolders)[number]) => {
    setEditingFolderId(folder.id)
    setFolderName(folder.name)
    setFolderFreq(folder.frequency)
    setFolderWeeks(folder.weeksCount)
    setFolderColor(folder.colorId)
    setFolderTplIds(folder.templateIds)
    setOpenedFolderId(null)
    setFolderModalOpen(true)
  }

  const handleSaveFolder = () => {
    if (!folderName.trim()) {
      toast.error(t('Donne un nom à ton programme', 'Enter a program name'))
      return
    }
    if (editingFolderId) {
      updateProgramFolder(editingFolderId, {
        name: folderName.trim(),
        frequency: folderFreq,
        colorId: folderColor,
        templateIds: folderTplIds,
        weeksCount: Math.max(1, folderWeeks),
      })
      toast.success(t('Programme mis à jour', 'Program updated'))
    } else {
      createProgramFolder({
        name: folderName.trim(),
        frequency: folderFreq,
        colorId: folderColor,
        templateIds: folderTplIds,
        weeksCount: Math.max(1, folderWeeks),
        currentWeek: 1,
      })
      toast.success(t('Programme créé', 'Program created'))
    }
    setEditingFolderId(null)
    setFolderName('')
    setFolderTplIds([])
    setFolderModalOpen(false)
    setProgramsOpen(true)
  }

  const renderTemplateRow = (
    tpl: WorkoutTemplate,
    dragHandle?: React.ReactNode,
    standalone = false,
  ) => (
    <div
      key={tpl.id}
      className={cn(
        'relative flex items-center justify-between overflow-hidden py-3 pr-2 pl-4',
        standalone && 'bento-surface rounded-[18px]',
      )}
    >
      <span
        aria-hidden="true"
        className="absolute top-2.5 bottom-2.5 left-1.5 w-[3.5px] rounded-full"
        style={{ backgroundColor: getWorkoutColorHex(tpl.colorId) }}
      />
      <div className="flex min-w-0 flex-1 items-center gap-1.5 pl-1">
        {reorderMode && dragHandle}
        <button
          type="button"
          onClick={() => onStartTemplate(tpl)}
          className="min-w-0 flex-1 pr-2 text-left"
        >
          <p className="truncate text-[14px] font-medium text-white">
            {tpl.name}
          </p>
          <p className="truncate text-[11px] text-zinc-500">
            {formatTemplateSummary(tpl, lang)}
          </p>
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={() => toggleFavoriteTemplate(tpl.id)}
          aria-label={t('Basculer favori', 'Toggle favorite')}
          className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-600 active:scale-90"
        >
          <Heart
            className={cn(
              'h-4 w-4',
              tpl.favorite && 'fill-white text-white',
            )}
          />
        </button>
        <button
          type="button"
          onClick={() => setMenuTemplate(tpl)}
          aria-label={t(`Options pour ${tpl.name}`, `Options for ${tpl.name}`)}
          className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-500 hover:text-white active:scale-90"
        >
          <MoreVertical className="h-4 w-4" />
        </button>
      </div>
    </div>
  )

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between pt-1">
        <h1 className="text-[26px] font-bold tracking-tight text-white">
          Workouts
        </h1>

        <button
          type="button"
          onClick={() => setCreateMenuOpen(true)}
          className="flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-black active:scale-95"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
          {t('Créer', 'Create')}
        </button>
      </header>

      {/* Section Programmes (séparée & discrète comme StrengthLog 15-20-05) */}
      <section className="space-y-2.5">
        <button
          type="button"
          onClick={() => setProgramsOpen((v) => !v)}
          className="flex w-full items-center justify-between px-0.5 text-left"
        >
          <h2 className="text-[16px] font-bold text-white">
            {t('Programmes', 'Programs')}{' '}
            <span className="text-xs font-normal text-zinc-500">
              ({programFolders.length})
            </span>
          </h2>
          <ChevronDown
            className={cn(
              'h-4 w-4 text-zinc-500 transition-transform',
              programsOpen && 'rotate-180',
            )}
          />
        </button>

        {programsOpen && (
          <>
            {programFolders.length === 0 ? (
              <BentoBox span={2} className="flex items-center justify-between p-3.5">
                <span className="text-xs text-zinc-500">
                  {t('Aucun programme structuré créé.', 'No structured program created.')}
                </span>
                <button
                  type="button"
                  onClick={openCreateFolderModal}
                  className="text-xs font-semibold text-white"
                >
                  + {t('Créer', 'Create')}
                </button>
              </BentoBox>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {programFolders.map((prog) => (
                  <button
                    key={prog.id}
                    type="button"
                    onClick={() => setOpenedFolderId(prog.id)}
                    className="pt-2 text-left transition-transform active:scale-[0.98]"
                  >
                    <div className="h-4 w-20 rounded-t-[14px] border-t border-x border-white/[0.06] bg-[#1a1a1e]" />
                    <div className="bento-surface -mt-1 flex min-h-[118px] flex-col justify-between rounded-[22px] rounded-tl-none p-4">
                      <div className="flex items-center justify-between">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{
                            backgroundColor: getWorkoutColorHex(prog.colorId),
                          }}
                        />
                        <span className="text-[10px] font-semibold text-zinc-400">
                          Sem. {prog.currentWeek}/{prog.weeksCount}
                        </span>
                      </div>
                      <div>
                        <p className="line-clamp-2 text-[14px] font-semibold leading-snug text-white">
                          {prog.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-zinc-500">
                          {prog.frequency} · {prog.templateIds.length} {t('séances', 'workouts')}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {/* Section Workouts (séances préfaites colorées) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[16px] font-bold text-white">Workouts</h2>
          <button
            type="button"
            hidden={templates.length < 2}
            onClick={() => setReorderMode((v) => !v)}
            className={cn(
              'flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
              reorderMode
                ? 'border-white bg-white text-black'
                : 'border-white/[0.08] bg-[#141416] text-zinc-400',
            )}
          >
            <ArrowUpDown className="h-3 w-3" />
            <span>{reorderMode ? t('Terminer', 'Done') : t('Réordonner', 'Reorder')}</span>
          </button>
        </div>

        {templates.length === 0 ? (
          <BentoBox span={2} className="space-y-3 p-5 text-center">
            <p className="text-sm text-zinc-400">
              {t(
                'Aucun workout enregistré. Crée un modèle réutilisable (exercices, séries, couleur) ou suis un programme depuis le bouton +.',
                'No saved workouts yet. Build a reusable template or follow a program from the + button.',
              )}
            </p>
            <button
              type="button"
              onClick={onCreateTemplate}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-xs font-semibold text-black active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              {t('Créer un workout', 'Create a workout')}
            </button>
          </BentoBox>
        ) : reorderMode ? (
          <SortableList
            items={templates}
            onReorder={reorderTemplates}
            className="space-y-2"
            renderItem={(tpl, _idx, handle) =>
              renderTemplateRow(tpl, handle, true)
            }
          />
        ) : (
          <BentoBox span={2} className="divide-y divide-white/[0.06] p-0">
            {templates.map((tpl) => renderTemplateRow(tpl))}
          </BentoBox>
        )}
      </section>

      {/* Menu choix Créer (Workout vs Programme) */}
      {createMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setCreateMenuOpen(false)}
        >
          <div
            className="bento-surface w-full max-w-md divide-y divide-white/[0.06] overflow-hidden rounded-[24px]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                setCreateMenuOpen(false)
                onCreateTemplate()
              }}
              className="flex w-full items-center gap-3 px-4 py-4 text-left text-sm font-semibold text-white hover:bg-white/[0.04]"
            >
              <Plus className="h-4 w-4 text-zinc-200" />
              <div>
                <p>{t('Nouveau Workout (séance préfaite)', 'New Workout (template)')}</p>
                <p className="text-xs font-normal text-zinc-500">
                  {t("Avec couleur d'étiquetage et surcharge progressive", 'With color tag and progressive overload')}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                setCreateMenuOpen(false)
                openCreateFolderModal()
              }}
              className="flex w-full items-center gap-3 px-4 py-4 text-left text-sm font-semibold text-white hover:bg-white/[0.04]"
            >
              <FolderPlus className="h-4 w-4 text-zinc-200" />
              <div>
                <p>{t('Nouveau Programme structuré', 'New structured Program')}</p>
                <p className="text-xs font-normal text-zinc-500">
                  {t('Dossier regroupant plusieurs séances sur N semaines', 'Folder grouping several workouts over N weeks')}
                </p>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Menu contextuel ⋮ d'un Workout */}
      {menuTemplate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-md"
          onClick={() => setMenuTemplate(null)}
        >
          <div
            className="bento-surface w-full max-w-sm divide-y divide-white/[0.06] overflow-hidden rounded-[24px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 text-sm font-bold text-white">
              {menuTemplate.name}
            </div>
            <button
              type="button"
              onClick={() => {
                const t = menuTemplate
                setMenuTemplate(null)
                onStartTemplate(t)
              }}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm text-white hover:bg-white/[0.04]"
            >
              <Play className="h-4 w-4 text-emerald-400" />
              {t('Démarrer la séance', 'Start workout')}
            </button>
            <button
              type="button"
              onClick={() => {
                const t = menuTemplate
                setMenuTemplate(null)
                onEditTemplate(t)
              }}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm text-white hover:bg-white/[0.04]"
            >
              <Pencil className="h-4 w-4 text-zinc-300" />
              {t('Modifier le workout', 'Edit workout')}
            </button>
            <button
              type="button"
              onClick={() => {
                duplicateTemplate(menuTemplate.id)
                setMenuTemplate(null)
                toast.success(t('Workout dupliqué', 'Workout duplicated'))
              }}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm text-white hover:bg-white/[0.04]"
            >
              <Copy className="h-4 w-4 text-zinc-300" />
              {t('Dupliquer', 'Duplicate')}
            </button>
            <button
              type="button"
              onClick={() => {
                deleteTemplate(menuTemplate.id)
                setMenuTemplate(null)
                toast.success(t('Workout supprimé', 'Workout deleted'))
              }}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm text-rose-400 hover:bg-white/[0.04]"
            >
              <Trash2 className="h-4 w-4" />
              {t('Supprimer', 'Delete')}
            </button>
          </div>
        </div>
      )}

      {/* Tiroir détail d'un Programme */}
      <Drawer.Root
        open={Boolean(openedFolder)}
        onOpenChange={(o) => !o && setOpenedFolderId(null)}
      >
        <AppDrawerPortal>
          <Drawer.Overlay className="fixed inset-0 z-40 bg-black/80 backdrop-blur-xs" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[min(85dvh,calc(100%-3.25rem))] max-w-md flex-col rounded-t-[30px] border-t border-white/10 bg-[#0d0d10] px-4 pt-3 pb-safe outline-none">
            <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-white/20" />
            {openedFolder && (
              <>
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <Drawer.Title className="text-[18px] font-bold text-white">
                      {openedFolder.name}
                    </Drawer.Title>
                    <Drawer.Description className="text-xs text-zinc-500">
                      {t('Semaine', 'Week')} {openedFolder.currentWeek} /{' '}
                      {openedFolder.weeksCount} · {openedFolder.frequency}
                    </Drawer.Description>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditFolderModal(openedFolder)}
                      aria-label={t('Modifier le programme', 'Edit program')}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-zinc-300 hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteProgramFolder(openedFolder.id)
                        setOpenedFolderId(null)
                        toast.success(t('Programme supprimé', 'Program deleted'))
                      }}
                      aria-label={t('Supprimer le programme', 'Delete program')}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-500/15 text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenedFolderId(null)}
                      aria-label={t('Fermer', 'Close')}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-zinc-400"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mb-3 flex items-center justify-between rounded-2xl bg-black/45 px-3.5 py-2.5 text-xs">
                  <span className="text-zinc-300">{t('Progression semaine', 'Weekly progression')}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateProgramFolder(openedFolder.id, {
                          currentWeek: Math.max(1, openedFolder.currentWeek - 1),
                        })
                      }
                      className="rounded-full bg-white/10 px-2.5 py-1 text-white"
                    >
                      -
                    </button>
                    <span className="font-bold text-white tabular-nums">
                      S{openedFolder.currentWeek}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateProgramFolder(openedFolder.id, {
                          currentWeek: Math.min(
                            openedFolder.weeksCount,
                            openedFolder.currentWeek + 1,
                          ),
                        })
                      }
                      className="rounded-full bg-white/10 px-2.5 py-1 text-white"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto pb-4">
                  {openedFolder.templateIds.length === 0 ? (
                    <div className="bento-surface space-y-2.5 rounded-2xl p-4 text-center">
                      <p className="text-xs text-zinc-500">
                        {t(
                          'Aucune séance liée à ce programme.',
                          'No workouts linked to this program yet.',
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => openEditFolderModal(openedFolder)}
                        className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black"
                      >
                        {t('Ajouter des séances', 'Add workouts')}
                      </button>
                    </div>
                  ) : (
                    openedFolder.templateIds.map((tid) => {
                      const tpl = templates.find((t) => t.id === tid)
                      if (!tpl) return null
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => {
                            setOpenedFolderId(null)
                            onStartTemplate(tpl)
                          }}
                          className="bento-surface flex w-full items-center justify-between rounded-2xl px-3.5 py-3 text-left"
                        >
                          <span className="text-sm font-semibold text-white">
                            {tpl.name}
                          </span>
                          <Play className="h-4 w-4 text-emerald-400" />
                        </button>
                      )
                    })
                  )}
                </div>
              </>
            )}
          </Drawer.Content>
        </AppDrawerPortal>
      </Drawer.Root>

      {/* Tiroir Création Programme */}
      <Drawer.Root open={folderModalOpen} onOpenChange={setFolderModalOpen}>
        <AppDrawerPortal>
          <Drawer.Overlay className="fixed inset-0 z-40 bg-black/80 backdrop-blur-xs" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[min(88dvh,calc(100%-3.25rem))] max-w-md flex-col rounded-t-[30px] border-t border-white/10 bg-[#0d0d10] px-4 pt-3 pb-safe outline-none">
            <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-white/20" />
            <div className="mb-3 flex items-center justify-between">
              <Drawer.Title className="text-[18px] font-bold text-white">
                {editingFolderId
                  ? t('Modifier le programme', 'Edit program')
                  : t('Nouveau programme', 'New program')}
              </Drawer.Title>
              <button
                type="button"
                onClick={() => setFolderModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-zinc-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <Drawer.Description className="sr-only">
              {t('Créer un dossier programme regroupant plusieurs séances', 'Create a program folder grouping several workouts')}
            </Drawer.Description>

            <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto pb-4 text-xs">
              <input
                type="text"
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder={t('Nom du programme (ex: Bloc Hypertrophie)', 'Program name (e.g. Hypertrophy Block)')}
                className="w-full rounded-2xl border border-white/[0.08] bg-black/45 px-3.5 py-3 text-sm font-semibold text-white outline-none"
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={folderFreq}
                  onChange={(e) => setFolderFreq(e.target.value)}
                  placeholder={t('Fréquence', 'Frequency')}
                  className="rounded-2xl border border-white/[0.08] bg-black/45 px-3 py-2.5 text-white outline-none"
                />
                <label className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-black/45 px-3 py-2.5 text-zinc-400">
                  <span>{t('Semaines', 'Weeks')}</span>
                  <input
                    type="number"
                    value={folderWeeks}
                    onChange={(e) =>
                      setFolderWeeks(Math.max(1, parseInt(e.target.value, 10) || 4))
                    }
                    className="w-12 bg-transparent text-right font-bold text-white outline-none"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                {WORKOUT_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setFolderColor(c.id)}
                    className={cn(
                      'h-7 w-7 rounded-full border',
                      folderColor === c.id
                        ? 'scale-110 border-white'
                        : 'border-transparent opacity-65',
                    )}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>

              <div className="space-y-1.5">
                <p className="font-semibold text-zinc-400">
                  Inclure des workouts ({folderTplIds.length})
                </p>
                {templates.map((t) => {
                  const selected = folderTplIds.includes(t.id)
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        setFolderTplIds((prev) =>
                          prev.includes(t.id)
                            ? prev.filter((id) => id !== t.id)
                            : [...prev, t.id],
                        )
                      }
                      className={cn(
                        'flex w-full items-center justify-between rounded-2xl border px-3 py-2.5 text-left',
                        selected
                          ? 'border-white/30 bg-white/[0.08] text-white'
                          : 'border-white/[0.06] bg-black/35 text-zinc-400',
                      )}
                    >
                      <span>{t.name}</span>
                      <span>{selected ? '✓' : '+'}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="pt-2 pb-4">
              <button
                type="button"
                onClick={handleSaveFolder}
                className="flex h-12 w-full items-center justify-center rounded-full bg-white text-sm font-semibold text-black"
              >
                {editingFolderId
                  ? t('Enregistrer', 'Save changes')
                  : t('Créer le programme', 'Create program')}
              </button>
            </div>
          </Drawer.Content>
        </AppDrawerPortal>
      </Drawer.Root>
    </div>
  )
}
