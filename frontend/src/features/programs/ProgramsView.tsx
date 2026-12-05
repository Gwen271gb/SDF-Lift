import { useState } from 'react'
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  Copy,
  FolderPlus,
  Heart,
  MoreVertical,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { BentoBox } from '@/components/ui/BentoBox'
import { SortableList } from '@/components/ui/SortableList'
import { getExerciseById, getMuscleLabel } from '@/data/exerciseCatalog'
import { getWorkoutColorHex, WORKOUT_COLORS } from '@/data/workoutColors'
import { useI18n } from '@/lib/i18n'
import { useAppData } from '@/store/AppDataContext'
import { cn } from '@/lib/utils'
import type { WorkoutColorToken, WorkoutTemplate } from '@/types/workout'
import { IconButton } from '@/components/ui/IconButton'
import { MaterialShape, type MaterialShapeName } from '@/components/ui/MaterialShape'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Sheet, SheetHeader } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { MenuItem } from '@/components/ui/MenuItem'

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

const TEMPLATE_SHAPES: MaterialShapeName[] = [
  'cookie9',
  'clover4',
  'sunny',
  'flower',
  'puffy',
  'gem',
  'cookie6',
  'pentagon',
  'softBurst',
  'clover8',
  'arch',
  'cookie4',
]

/** Stable Material shape for a workout (its "avatar"). */
function templateShape(id: string): MaterialShapeName {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return TEMPLATE_SHAPES[h % TEMPLATE_SHAPES.length]
}

function templateInitials(name: string) {
  const words = name.replace(/[()]/g, ' ').split(/\s+/).filter(Boolean)
  return ((words[0]?.[0] ?? '') + (words[1]?.match(/^[A-Za-z0-9]/) ? words[1][0] : '')).toUpperCase()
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
        'relative flex min-h-[76px] items-center justify-between gap-2 py-2.5 pr-1.5 pl-3',
        standalone && 'rounded-[24px] bg-surface-container',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {reorderMode && dragHandle}
        <button
          type="button"
          onClick={() => onStartTemplate(tpl)}
          className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
        >
          {/* Expressive avatar: each workout gets its own Material shape in its color */}
          <MaterialShape
            shape={templateShape(tpl.id)}
            fill="fill-current"
            className="h-12 w-12 text-title-medium-emphasized"
            style={{ color: getWorkoutColorHex(tpl.colorId) }}
          >
            <span className="text-surface">{templateInitials(tpl.name)}</span>
          </MaterialShape>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-title-medium-emphasized text-on-surface">
              {tpl.name}
            </span>
            <span className="block truncate text-body-medium text-on-surface-variant">
              {formatTemplateSummary(tpl, lang)}
            </span>
          </span>
        </button>
      </div>

      <div className="flex shrink-0 items-center">
        <IconButton
          variant="standard"
          icon={Heart}
          selected={tpl.favorite}
          iconClassName={cn(tpl.favorite && 'fill-current')}
          label={t('Basculer favori', 'Toggle favorite')}
          onClick={() => toggleFavoriteTemplate(tpl.id)}
        />
        <IconButton
          variant="standard"
          icon={MoreVertical}
          label={t(`Options pour ${tpl.name}`, `Options for ${tpl.name}`)}
          onClick={() => setMenuTemplate(tpl)}
        />
      </div>
    </div>
  )

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between pt-1">
        <h1 className="text-display-small-emphasized text-on-surface">
          Workouts
        </h1>

        <Button size="md" variant="container" icon={Plus} onClick={() => setCreateMenuOpen(true)}>
          {t('Créer', 'Create')}
        </Button>
      </header>

      {/* Section Programmes (séparée & discrète comme StrengthLog 15-20-05) */}
      <section className="space-y-3">
        <button
          type="button"
          onClick={() => setProgramsOpen((v) => !v)}
          className="flex w-full items-center justify-between px-1 text-left"
        >
          <h2 className="text-headline-small-emphasized text-on-surface">
            {t('Programmes', 'Programs')}{' '}
            <span className="text-title-medium text-on-surface-variant tabular-nums">
              {programFolders.length}
            </span>
          </h2>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-container-high text-on-surface-variant">
            <ChevronDown
              className={cn(
                'h-5 w-5 transition-transform duration-m3-medium-2',
                programsOpen && 'rotate-180',
              )}
            />
          </span>
        </button>

        {programsOpen && (
          <>
            {programFolders.length === 0 ? (
              <BentoBox span={2} className="flex items-center justify-between p-3.5">
                <span className="text-body-small text-outline">
                  {t('Aucun programme structuré créé.', 'No structured program created.')}
                </span>
                <button
                  type="button"
                  onClick={openCreateFolderModal}
                  className="text-body-small font-semibold text-on-surface"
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
                    <div className="h-4 w-20 rounded-t-[14px] border-t border-x border-outline-variant/50 bg-surface-container-high" />
                    <div className="bento-surface -mt-1 flex min-h-[118px] flex-col justify-between rounded-[22px] rounded-tl-none p-4">
                      <div className="flex items-center justify-between">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{
                            backgroundColor: getWorkoutColorHex(prog.colorId),
                          }}
                        />
                        <span className="text-[10px] font-semibold text-on-surface-variant">
                          Sem. {prog.currentWeek}/{prog.weeksCount}
                        </span>
                      </div>
                      <div>
                        <p className="line-clamp-2 text-body-medium font-semibold leading-snug text-on-surface">
                          {prog.name}
                        </p>
                        <p className="mt-0.5 text-label-small text-outline">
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
      <section className="space-y-3">
        <SectionHeader
          title={t('Mes workouts', 'My workouts')}
          subtitle={t(`${templates.length} modèles · touche pour démarrer`, `${templates.length} templates · tap to start`)}
          actions={
            templates.length >= 2 && (
              <Button
                size="xs"
                variant={reorderMode ? 'filled' : 'tonal'}
                icon={reorderMode ? Check : ArrowUpDown}
                onClick={() => setReorderMode((v) => !v)}
              >
                {reorderMode ? t('Terminer', 'Done') : t('Réordonner', 'Reorder')}
              </Button>
            )
          }
        />

        {templates.length === 0 ? (
          <BentoBox span={2} className="space-y-3 p-5 text-center">
            <p className="text-body-medium text-on-surface-variant">
              {t(
                'Aucun workout enregistré. Crée un modèle réutilisable (exercices, séries, couleur) ou suis un programme depuis le bouton +.',
                'No saved workouts yet. Build a reusable template or follow a program from the + button.',
              )}
            </p>
            <Button
              size="sm"
              onClick={onCreateTemplate}
            >
              <Plus className="h-3.5 w-3.5" />
              {t('Créer un workout', 'Create a workout')}
            </Button>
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
          <BentoBox span={2} className="m3-list p-0">
            {templates.map((tpl) => renderTemplateRow(tpl))}
          </BentoBox>
        )}
      </section>

      {/* Menu choix Créer (Workout vs Programme) */}
      {createMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-surface-container-lowest/75 p-4 backdrop-blur-xs"
          onClick={() => setCreateMenuOpen(false)}
        >
          <div
            className="bento-surface w-full max-w-md divide-y divide-outline-variant/50 overflow-hidden rounded-[24px]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                setCreateMenuOpen(false)
                onCreateTemplate()
              }}
              className="flex w-full items-center gap-3 px-4 py-4 text-left text-body-medium font-semibold text-on-surface hover:bg-on-surface/[0.04]"
            >
              <Plus className="h-4 w-4 text-on-surface" />
              <div>
                <p>{t('Nouveau Workout (séance préfaite)', 'New Workout (template)')}</p>
                <p className="text-body-small font-normal text-outline">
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
              className="flex w-full items-center gap-3 px-4 py-4 text-left text-body-medium font-semibold text-on-surface hover:bg-on-surface/[0.04]"
            >
              <FolderPlus className="h-4 w-4 text-on-surface" />
              <div>
                <p>{t('Nouveau Programme structuré', 'New structured Program')}</p>
                <p className="text-body-small font-normal text-outline">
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/75 px-4 backdrop-blur-md"
          onClick={() => setMenuTemplate(null)}
        >
          <div
            className="bento-surface w-full max-w-sm divide-y divide-outline-variant/50 overflow-hidden rounded-[24px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 text-body-medium font-bold text-on-surface">
              {menuTemplate.name}
            </div>
            <MenuItem
              icon={Play}
              iconClassName="text-success"
              onClick={() => {
                const t = menuTemplate
                setMenuTemplate(null)
                onStartTemplate(t)
              }}
            >
              {t('Démarrer la séance', 'Start workout')}
            </MenuItem>
            <MenuItem
              icon={Pencil}
              onClick={() => {
                const t = menuTemplate
                setMenuTemplate(null)
                onEditTemplate(t)
              }}
            >
              {t('Modifier le workout', 'Edit workout')}
            </MenuItem>
            <MenuItem
              icon={Copy}
              onClick={() => {
                duplicateTemplate(menuTemplate.id)
                setMenuTemplate(null)
                toast.success(t('Workout dupliqué', 'Workout duplicated'))
              }}
            >
              {t('Dupliquer', 'Duplicate')}
            </MenuItem>
            <MenuItem
              destructive
              icon={Trash2}
              onClick={() => {
                deleteTemplate(menuTemplate.id)
                setMenuTemplate(null)
                toast.success(t('Workout supprimé', 'Workout deleted'))
              }}
            >
              {t('Supprimer', 'Delete')}
            </MenuItem>
          </div>
        </div>
      )}

      {/* Tiroir détail d'un Programme */}
      <Sheet
        open={Boolean(openedFolder)}
        onOpenChange={(o) => !o && setOpenedFolderId(null)}
        maxHeight="min(85dvh,calc(100% - 3.25rem))"
      >
        {openedFolder && (
          <>
            <SheetHeader
              title={openedFolder.name}
              description={
                <>
                  {t('Semaine', 'Week')} {openedFolder.currentWeek} /{' '}
                  {openedFolder.weeksCount} · {openedFolder.frequency}
                </>
              }
              showDescription
              actions={
                <>
                  <IconButton
                    icon={Pencil}
                    label={t('Modifier le programme', 'Edit program')}
                    size="sm"
                    onClick={() => openEditFolderModal(openedFolder)}
                  />
                  <IconButton
                    icon={Trash2}
                    label={t('Supprimer le programme', 'Delete program')}
                    variant="error"
                    size="sm"
                    onClick={() => {
                      deleteProgramFolder(openedFolder.id)
                      setOpenedFolderId(null)
                      toast.success(t('Programme supprimé', 'Program deleted'))
                    }}
                  />
                </>
              }
            />

            <div className="mb-3 flex items-center justify-between rounded-2xl bg-surface-container-lowest/45 px-3.5 py-2.5 text-body-small">
              <span className="text-on-surface-variant">{t('Progression semaine', 'Weekly progression')}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    updateProgramFolder(openedFolder.id, {
                      currentWeek: Math.max(1, openedFolder.currentWeek - 1),
                    })
                  }
                  className="rounded-full bg-on-surface/10 px-2.5 py-1 text-on-surface"
                >
                  -
                </button>
                <span className="font-bold text-on-surface tabular-nums">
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
                  className="rounded-full bg-on-surface/10 px-2.5 py-1 text-on-surface"
                >
                  +
                </button>
              </div>
            </div>

            <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto pb-4">
              {openedFolder.templateIds.length === 0 ? (
                <div className="bento-surface space-y-2.5 rounded-2xl p-4 text-center">
                  <p className="text-body-small text-outline">
                    {t(
                      'Aucune séance liée à ce programme.',
                      'No workouts linked to this program yet.',
                    )}
                  </p>
                  <Button
                    size="xs"
                    onClick={() => openEditFolderModal(openedFolder)}
                  >
                    {t('Ajouter des séances', 'Add workouts')}
                  </Button>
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
                      <span className="text-body-medium font-semibold text-on-surface">
                        {tpl.name}
                      </span>
                      <Play className="h-4 w-4 text-success" />
                    </button>
                  )
                })
              )}
            </div>
          </>
        )}
      </Sheet>

      {/* Tiroir Création Programme */}
      <Sheet
        open={folderModalOpen}
        onOpenChange={setFolderModalOpen}
        maxHeight="min(88dvh,calc(100% - 3.25rem))"
      >
        <SheetHeader
          title={editingFolderId
          ? t('Modifier le programme', 'Edit program')
          : t('Nouveau programme', 'New program')}
          description={t('Créer un dossier programme regroupant plusieurs séances', 'Create a program folder grouping several workouts')}
        />

        <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto pb-4 text-body-small">
          <input
            type="text"
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            placeholder={t('Nom du programme (ex: Bloc Hypertrophie)', 'Program name (e.g. Hypertrophy Block)')}
            className="w-full rounded-2xl border border-outline-variant/50 bg-surface-container-lowest/45 px-3.5 py-3 text-body-medium font-semibold text-on-surface outline-none"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={folderFreq}
              onChange={(e) => setFolderFreq(e.target.value)}
              placeholder={t('Fréquence', 'Frequency')}
              className="rounded-2xl border border-outline-variant/50 bg-surface-container-lowest/45 px-3 py-2.5 text-on-surface outline-none"
            />
            <label className="flex items-center justify-between rounded-2xl border border-outline-variant/50 bg-surface-container-lowest/45 px-3 py-2.5 text-on-surface-variant">
              <span>{t('Semaines', 'Weeks')}</span>
              <input
                type="number"
                value={folderWeeks}
                onChange={(e) =>
                  setFolderWeeks(Math.max(1, parseInt(e.target.value, 10) || 4))
                }
                className="w-12 bg-transparent text-right font-bold text-on-surface outline-none"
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
                    ? 'scale-110 border-primary'
                    : 'border-transparent opacity-65',
                )}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>

          <div className="space-y-1.5">
            <p className="font-semibold text-on-surface-variant">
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
                      ? 'border-outline bg-on-surface/[0.08] text-on-surface'
                      : 'border-outline-variant/50 bg-surface-container-lowest/35 text-on-surface-variant',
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
          <Button
            size="md"
            fullWidth
            onClick={handleSaveFolder}
          >
            {editingFolderId
              ? t('Enregistrer', 'Save changes')
              : t('Créer le programme', 'Create program')}
          </Button>
        </div>
      </Sheet>
    </div>
  )
}
