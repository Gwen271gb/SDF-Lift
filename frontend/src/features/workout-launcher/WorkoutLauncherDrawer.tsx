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
import { AppDrawerPortal } from '@/components/layout/AppDrawerPortal'
import { getExerciseById, getMuscleLabel } from '@/data/exerciseCatalog'
import {
  INITIAL_WORKOUT_TEMPLATES,
  QUICK_PROGRAMS,
  type ProgramSummary,
} from '@/data/seedWorkouts'
import { getWorkoutColorHex } from '@/data/workoutColors'
import { useI18n } from '@/lib/i18n'
import { useAppData } from '@/store/AppDataContext'
import { cn } from '@/lib/utils'
import type { LoggedWorkout, WorkoutTemplate } from '@/types/workout'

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
    <Drawer.Root open={open} onOpenChange={handleOpenChange}>
      <AppDrawerPortal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-black/80 backdrop-blur-xs" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[min(88dvh,calc(100%-3.25rem))] max-w-md flex-col rounded-t-[30px] border-t border-white/10 bg-[#0d0d10] outline-none">
          <div className="shrink-0 pt-3 pb-2">
            <div className="mx-auto h-1.5 w-11 rounded-full bg-white/20" />
          </div>

          {previewProgram ? (
            <div className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-4 pt-1 pb-6">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPreviewProgram(null)}
                  aria-label={t('Retour', 'Back')}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-[#18181b] text-white active:scale-95"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <Drawer.Title className="truncate text-[17px] font-bold text-white">
                    {previewProgram.name}
                  </Drawer.Title>
                  <Drawer.Description className="text-xs text-zinc-400">
                    {isEn
                      ? previewProgram.frequencyEn
                      : previewProgram.frequency}{' '}
                    · {previewProgram.weeksCount} {t('semaines', 'weeks')}
                  </Drawer.Description>
                </div>
              </div>

              <div className="bento-surface space-y-2 rounded-[20px] p-4">
                <p className="text-xs leading-relaxed text-zinc-300">
                  {isEn
                    ? previewProgram.descriptionEn
                    : previewProgram.description}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {t('Séances incluses', 'Included workouts')}
                </p>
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
                      className="bento-surface relative flex w-full items-center justify-between overflow-hidden rounded-[18px] py-3 pr-3.5 pl-4 text-left active:scale-[0.99]"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 w-[3.5px]"
                        style={{
                          backgroundColor: getWorkoutColorHex(tpl.colorId),
                        }}
                      />
                      <div className="min-w-0 pr-2">
                        <p className="truncate text-[14px] font-medium text-white">
                          {tpl.name}
                        </p>
                        <p className="truncate text-[11px] text-zinc-500">
                          {summarizeTemplateMuscles(tpl, lang)}
                        </p>
                      </div>
                      <Play className="h-4 w-4 shrink-0 text-emerald-400" />
                    </button>
                  )
                })}
              </div>

              {(() => {
                const alreadyAdded = programFolders.some(
                  (p) =>
                    p.name.toLowerCase() === previewProgram.name.toLowerCase(),
                )
                return (
                  <button
                    type="button"
                    onClick={() => handleFollowProgram(previewProgram)}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-black active:scale-[0.98]"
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
                  </button>
                )
              })()}
            </div>
          ) : (
          <div className="no-scrollbar flex-1 space-y-6 overflow-y-auto px-4 pt-2 pb-6">
            {/* Programmes rapides */}
            <section className="space-y-2.5">
              <Drawer.Title className="text-[16px] font-semibold text-white">
                {t('Suivre un programme', 'Follow a program')}
              </Drawer.Title>
              <Drawer.Description className="sr-only">
                {t(
                  'Choisis une routine structurée ou démarre une séance',
                  'Choose a structured routine or start a workout',
                )}
              </Drawer.Description>

              <div className="space-y-2">
                {QUICK_PROGRAMS.slice(0, 2).map((program) => {
                  const alreadyAdded = programFolders.some(
                    (p) => p.name.toLowerCase() === program.name.toLowerCase(),
                  )
                  return (
                    <button
                      key={program.id}
                      type="button"
                      onClick={() => setPreviewProgram(program)}
                      className="bento-surface flex w-full items-center justify-between rounded-[18px] p-3.5 text-left transition-transform active:scale-[0.985]"
                    >
                      <div className="flex items-center gap-3.5">
                        <span
                          className="flex h-10 w-10 items-center justify-center rounded-xl text-black"
                          style={{ backgroundColor: program.color }}
                        >
                          <Dumbbell className="h-5 w-5" />
                        </span>
                        <div>
                          <p className="text-[14px] font-semibold text-white">
                            {program.name}
                          </p>
                          <p className="text-xs text-zinc-400">
                            {isEn ? program.frequencyEn : program.frequency}
                            {alreadyAdded
                              ? ` · ${t('Suivi', 'Following')}`
                              : ''}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-zinc-600" />
                    </button>
                  )
                })}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenChange(false)
                      onBrowsePrograms()
                    }}
                    className="bento-surface flex items-center justify-between rounded-[18px] px-3 py-3 text-left transition-transform active:scale-[0.985]"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.08] text-white">
                        <Layers className="h-4 w-4" />
                      </span>
                      <span className="text-xs font-medium text-white">
                        {t('Programmes', 'Programs')}
                      </span>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 text-zinc-600" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onOpenChange(false)
                      onCreateTemplate()
                    }}
                    className="bento-surface flex items-center justify-between rounded-[18px] px-3 py-3 text-left transition-transform active:scale-[0.985]"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.08] text-white">
                        <Palette className="h-4 w-4" />
                      </span>
                      <span className="text-xs font-medium text-white">
                        {t('Créer modèle', 'New template')}
                      </span>
                    </div>
                    <Plus className="h-3.5 w-3.5 text-zinc-400" />
                  </button>
                </div>
              </div>
            </section>

            {/* Séances favorites */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold text-white">
                  {t('Séances favorites', 'Favorite workouts')}
                </h3>
                <span className="text-xs text-zinc-500">
                  {favorites.length}{' '}
                  {t(
                    `modèle${favorites.length > 1 ? 's' : ''}`,
                    `template${favorites.length !== 1 ? 's' : ''}`,
                  )}
                </span>
              </div>

              {favorites.length === 0 ? (
                <div className="bento-surface rounded-[18px] p-4 text-center text-xs text-zinc-500">
                  {t(
                    'Ajoute un ♥ sur tes workouts dans Programmes pour les retrouver ici.',
                    'Tap ♥ on your workouts in Programs to pin them here.',
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {favorites.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="bento-surface relative flex items-center justify-between overflow-hidden rounded-[18px] py-3 pr-3 pl-4"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 w-[3.5px]"
                        style={{ backgroundColor: getWorkoutColorHex(tpl.colorId) }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onOpenChange(false)
                          onStartTemplate(tpl)
                        }}
                        className="min-w-0 flex-1 pr-2 text-left"
                      >
                        <p className="truncate text-[14px] font-medium text-white">
                          {tpl.name}
                        </p>
                        <p className="truncate text-xs text-zinc-500">
                          {summarizeTemplateMuscles(tpl, lang)}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFavoriteTemplate(tpl.id)}
                        aria-label={t(`Retirer ${tpl.name} des favoris`, `Remove ${tpl.name} from favorites`)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white transition-transform active:scale-90"
                      >
                        <Heart
                          className={cn(
                            'h-4 w-4',
                            tpl.favorite && 'fill-white',
                          )}
                        />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Refaire une séance passée */}
            <section className="space-y-2.5">
              <h3 className="text-[15px] font-semibold text-white">
                {t('Refaire une séance passée', 'Repeat a previous workout')}
              </h3>
              <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
                {recentLogs.map((log) => (
                  <button
                    key={log.id}
                    type="button"
                    onClick={() => {
                      onOpenChange(false)
                      onStartFromLog(log)
                    }}
                    className="bento-surface relative flex min-w-[172px] shrink-0 flex-col justify-between overflow-hidden rounded-[18px] p-3.5 pl-4 text-left active:scale-[0.98]"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-[3.5px]"
                      style={{ backgroundColor: getWorkoutColorHex(log.colorId) }}
                    />
                    <p className="line-clamp-1 text-[13px] font-semibold text-white">
                      {log.title}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-500">
                      <span>
                        {new Date(log.startedAt).toLocaleDateString(isEn ? 'en-US' : 'fr-FR', {
                          day: '2-digit',
                          month: 'short',
                        })}
                      </span>
                      <Play className="h-3 w-3 text-zinc-400" />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>
          )}

          {!previewProgram && (
          <div className="shrink-0 border-t border-white/[0.06] bg-[#0d0d10]/95 px-4 pt-3 pb-safe">
            <button
              type="button"
              onClick={() => {
                onOpenChange(false)
                onStartFreeWorkout()
              }}
              className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-white text-[15px] font-semibold text-black shadow-[0_8px_24px_rgba(255,255,255,0.12)] transition-transform active:scale-[0.98]"
            >
              <Plus className="h-5 w-5" strokeWidth={2.4} />
              {t('Démarrer une nouvelle séance', 'Start a new workout')}
            </button>
          </div>
          )}
        </Drawer.Content>
      </AppDrawerPortal>
    </Drawer.Root>
  )
}
