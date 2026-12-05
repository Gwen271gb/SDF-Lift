import { useState } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Dumbbell,
  Heart,
  Layers,
  Palette,
  Play,
  Plus,
} from 'lucide-react'
import { toast } from 'sonner'
import { Drawer } from 'vaul'
import { getExerciseById, getMuscleLabel } from '@/data/exerciseCatalog'
import {
  INITIAL_WORKOUT_TEMPLATES,
  QUICK_PROGRAMS,
  type ProgramSummary,
} from '@/data/seedWorkouts'
import { motion } from 'motion/react'
import { springs } from '@/theme'
import { MaterialShape } from '@/components/ui/MaterialShape'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { WorkoutAvatar } from '@/components/workout/WorkoutAvatar'
import { useI18n } from '@/lib/i18n'
import { useAppData } from '@/store/AppDataContext'
import { cn } from '@/lib/utils'
import type { LoggedWorkout, WorkoutTemplate } from '@/types/workout'
import { IconButton } from '@/components/ui/IconButton'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'

interface WorkoutLauncherDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onStartTemplate: (tpl: WorkoutTemplate) => void
  onStartFromLog: (log: LoggedWorkout) => void
  onStartFreeWorkout: () => void
  onCreateTemplate: () => void
  onBrowsePrograms: () => void
}

function summarizeTemplateMuscles(
  tpl: WorkoutTemplate,
  lang: 'fr' | 'en',
): string {
  const names = new Set<string>()
  for (const id of tpl.exerciseIds) {
    const ex = getExerciseById(id)
    if (!ex) continue
    for (const m of ex.primaryMuscles) {
      names.add(getMuscleLabel(m, lang))
      if (names.size >= 3) break
    }
    if (names.size >= 3) break
  }
  return (
    Array.from(names).join(', ') ||
    `${tpl.exerciseIds.length} ${lang === 'en' ? 'exercises' : 'exercices'}`
  )
}

export function WorkoutLauncherDrawer({
  open,
  onOpenChange,
  onStartTemplate,
  onStartFromLog,
  onStartFreeWorkout,
  onCreateTemplate,
  onBrowsePrograms,
}: WorkoutLauncherDrawerProps) {
  const {
    templates,
    logs,
    programFolders,
    toggleFavoriteTemplate,
    followQuickProgram,
  } = useAppData()
  const { t, lang, isEn } = useI18n()
  const [previewProgram, setPreviewProgram] = useState<ProgramSummary | null>(
    null,
  )

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setPreviewProgram(null)
    onOpenChange(nextOpen)
  }

  const handleFollowProgram = (program: ProgramSummary) => {
    const created = followQuickProgram(
      program,
      isEn ? program.frequencyEn : program.frequency,
    )
    if (created) {
      toast.success(
        t(
          `Programme « ${program.name} » ajouté`,
          `Program "${program.name}" added`,
        ),
      )
    }
    setPreviewProgram(null)
    onOpenChange(false)
    onBrowsePrograms()
  }

  const favorites = templates.filter((t) => t.favorite)
  const recentLogs = [...logs]
    .sort(
      (a, b) =>
        new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
    )
    .slice(0, 8)

  return (
    <Sheet
      open={open}
      onOpenChange={handleOpenChange}
      maxHeight="min(88dvh,calc(100% - 3.25rem))"
      flush
    >

      {previewProgram ? (
        <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-4 pt-1 pb-6">
          <IconButton
            icon={ArrowLeft}
            variant="tonal"
            label={t('Retour', 'Back')}
            onClick={() => setPreviewProgram(null)}
          />

          {/* Program hero: big shape, display title, key figures */}
          <div className="relative overflow-hidden rounded-[32px] bg-primary-container p-5 text-on-primary-container">
            <MaterialShape
              shape="clover8"
              spin
              fill="fill-current"
              className="pointer-events-none absolute -top-10 -right-10 h-40 w-40 opacity-25"
              style={{ color: previewProgram.color }}
            />
            <Drawer.Title className="relative text-headline-medium-emphasized">
              {previewProgram.name}
            </Drawer.Title>
            <Drawer.Description className="relative mt-2 text-body-medium opacity-90">
              {isEn ? previewProgram.descriptionEn : previewProgram.description}
            </Drawer.Description>
            <div className="relative mt-4 flex flex-wrap gap-2">
              <span className="rounded-full bg-on-primary-container/12 px-3 py-1.5 text-label-large-emphasized">
                {isEn ? previewProgram.frequencyEn : previewProgram.frequency}
              </span>
              <span className="rounded-full bg-on-primary-container/12 px-3 py-1.5 text-label-large-emphasized">
                {previewProgram.weeksCount} {t('semaines', 'weeks')}
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <SectionHeader className="px-0" title={t('Séances incluses', 'Included workouts')} />
            <div className="m3-list">
              {previewProgram.templateIds.map((tid) => {
                // Compte vierge : on montre aussi les séances du programme
                // pas encore copiées dans "Workouts"
                const tpl =
                  templates.find((item) => item.id === tid) ??
                  INITIAL_WORKOUT_TEMPLATES.find((item) => item.id === tid)
                if (!tpl) return null
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setPreviewProgram(null)
                      onOpenChange(false)
                      onStartTemplate(tpl)
                    }}
                    className="state-layer flex min-h-[72px] w-full items-center justify-between gap-3 px-3 text-left"
                  >
                    <span className="flex min-w-0 items-center gap-3.5">
                      <WorkoutAvatar shapeKey={tpl.id} name={tpl.name} colorId={tpl.colorId} />
                      <span className="min-w-0">
                        <span className="block truncate text-title-medium-emphasized text-on-surface">
                          {tpl.name}
                        </span>
                        <span className="block truncate text-body-medium text-on-surface-variant">
                          {summarizeTemplateMuscles(tpl, lang)}
                        </span>
                      </span>
                    </span>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                      <Play className="h-4 w-4 fill-current" />
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {(() => {
            const alreadyAdded = programFolders.some(
              (p) =>
                p.name.toLowerCase() === previewProgram.name.toLowerCase(),
            )
            return (
              <Button
                size="md"
                fullWidth
                className="h-16 text-title-large-emphasized"
                onClick={() => handleFollowProgram(previewProgram)}
              >
                {alreadyAdded ? (
                  <>
                    <Check className="h-4 w-4" strokeWidth={2.6} />
                    {t('Déjà suivi · Ouvrir Programmes', 'Already following · Open Programs')}
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" strokeWidth={2.6} />
                    {t('Suivre ce programme', 'Follow this program')}
                  </>
                )}
              </Button>
            )
          })()}
        </div>
      ) : (
      <div className="no-scrollbar flex-1 space-y-6 overflow-y-auto px-4 pt-2 pb-safe">
        <div>
          <Drawer.Title className="text-headline-medium-emphasized text-on-surface">
            {t('Lancer une séance', 'Start a workout')}
          </Drawer.Title>
          <Drawer.Description className="text-body-medium text-on-surface-variant">
            {t(
              'Choisis une routine structurée ou démarre une séance',
              'Choose a structured routine or start a workout',
            )}
          </Drawer.Description>
        </div>

        {/* Free workout: hero tile instead of a long sticky button */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={springs.fastSpatial}
          onClick={() => {
            onOpenChange(false)
            onStartFreeWorkout()
          }}
          aria-label={t('Démarrer une séance libre', 'Start a free workout')}
          className="state-layer relative flex w-full items-center gap-4 overflow-hidden rounded-[32px] bg-primary-container p-4 pr-5 text-left text-on-primary-container"
        >
          <MaterialShape
            shape="sunny"
            spin
            fill="fill-primary"
            className="h-[72px] w-[72px] shrink-0 text-on-primary"
          >
            <Plus className="h-9 w-9" strokeWidth={2.6} />
          </MaterialShape>
          <span className="min-w-0 flex-1">
            <span className="block text-headline-small-emphasized">{t('Séance libre', 'Free workout')}</span>
            <span className="block text-body-medium opacity-80">
              {t('Ajoute tes exercices au fur et à mesure', 'Add exercises as you go')}
            </span>
          </span>
          <ChevronRight className="h-6 w-6 shrink-0" />
        </motion.button>

        {/* Programmes rapides */}
        <section className="space-y-3">
          <SectionHeader title={t('Suivre un programme', 'Follow a program')} className="px-0" />
          <div className="m3-list">
            {QUICK_PROGRAMS.slice(0, 2).map((program, i) => {
              const alreadyAdded = programFolders.some(
                (p) => p.name.toLowerCase() === program.name.toLowerCase(),
              )
              return (
                <button
                  key={program.id}
                  type="button"
                  onClick={() => setPreviewProgram(program)}
                  className="state-layer flex min-h-[76px] w-full items-center justify-between gap-3 px-3 text-left"
                >
                  <span className="flex min-w-0 items-center gap-3.5">
                    <MaterialShape
                      shape={i === 0 ? 'clover8' : 'cookie12'}
                      fill="fill-current"
                      className="h-12 w-12"
                      style={{ color: program.color }}
                    >
                      <Dumbbell className="h-5 w-5 text-surface" strokeWidth={2.4} />
                    </MaterialShape>
                    <span className="min-w-0">
                      <span className="block truncate text-title-medium-emphasized text-on-surface">
                        {program.name}
                      </span>
                      <span className="block truncate text-body-medium text-on-surface-variant">
                        {isEn ? program.frequencyEn : program.frequency}
                        {alreadyAdded ? ` · ${t('Suivi', 'Following')}` : ''}
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-on-surface-variant" />
                </button>
              )
            })}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button
              size="md"
              variant="tonal"
              square
              icon={Layers}
              onClick={() => {
                onOpenChange(false)
                onBrowsePrograms()
              }}
            >
              {t('Programmes', 'Programs')}
            </Button>
            <Button
              size="md"
              variant="tonal"
              square
              icon={Palette}
              onClick={() => {
                onOpenChange(false)
                onCreateTemplate()
              }}
            >
              {t('Créer modèle', 'New template')}
            </Button>
          </div>
        </section>

        {/* Séances favorites */}
        <section className="space-y-3">
          <SectionHeader
            className="px-0"
            title={t('Séances favorites', 'Favorite workouts')}
            subtitle={`${favorites.length} ${t(
              `modèle${favorites.length > 1 ? 's' : ''}`,
              `template${favorites.length !== 1 ? 's' : ''}`,
            )}`}
          />

          {favorites.length === 0 ? (
            <div className="rounded-[24px] bg-surface-container p-4 text-center text-body-medium text-on-surface-variant">
              {t(
                'Ajoute un ♥ sur tes workouts dans Programmes pour les retrouver ici.',
                'Tap ♥ on your workouts in Programs to pin them here.',
              )}
            </div>
          ) : (
            <div className="m3-list">
              {favorites.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex min-h-[72px] items-center justify-between gap-2 py-2 pr-1.5 pl-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onOpenChange(false)
                      onStartTemplate(tpl)
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                  >
                    <WorkoutAvatar shapeKey={tpl.id} name={tpl.name} colorId={tpl.colorId} />
                    <span className="min-w-0">
                      <span className="block truncate text-title-medium-emphasized text-on-surface">
                        {tpl.name}
                      </span>
                      <span className="block truncate text-body-medium text-on-surface-variant">
                        {summarizeTemplateMuscles(tpl, lang)}
                      </span>
                    </span>
                  </button>
                  <IconButton
                    variant="standard"
                    icon={Heart}
                    selected={tpl.favorite}
                    iconClassName={cn(tpl.favorite && 'fill-current')}
                    label={t(`Retirer ${tpl.name} des favoris`, `Remove ${tpl.name} from favorites`)}
                    onClick={() => toggleFavoriteTemplate(tpl.id)}
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Refaire une séance passée */}
        <section className="space-y-3">
          <SectionHeader className="px-0" title={t('Refaire une séance passée', 'Repeat a previous workout')} />
          <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
            {recentLogs.map((log) => (
              <button
                key={log.id}
                type="button"
                onClick={() => {
                  onOpenChange(false)
                  onStartFromLog(log)
                }}
                className="state-layer flex w-[164px] shrink-0 flex-col gap-3 rounded-[28px] bg-surface-container p-4 text-left active:scale-[0.98]"
              >
                <span className="flex items-start justify-between">
                  <WorkoutAvatar shapeKey={log.templateId ?? log.title} name={log.title} colorId={log.colorId} size="sm" />
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-on-primary">
                    <Play className="h-4 w-4 fill-current" />
                  </span>
                </span>
                <span>
                  <span className="line-clamp-2 text-title-small-emphasized text-on-surface">{log.title}</span>
                  <span className="mt-0.5 block text-body-small text-on-surface-variant">
                    {new Date(log.startedAt).toLocaleDateString(isEn ? 'en-US' : 'fr-FR', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
      )}

    </Sheet>
  )
}
