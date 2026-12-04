import { useMemo, useState } from 'react'
import { ArrowLeft, HelpCircle, Search, X } from 'lucide-react'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import {
  getAllExercises,
  getMuscleLabel,
  matchesExerciseQuery,
} from '@/data/exerciseCatalog'
import { useI18n } from '@/lib/i18n'
import { computeMostTrainedExercises } from '@/lib/statsEngine'
import { useAppData } from '@/store/AppDataContext'
import type { ExerciseDefinition } from '@/types/workout'

type PickerTab = 'most-used' | 'all'

interface ExercisePickerViewProps {
  title?: string
  onBack: () => void
  onSelectExercise: (exerciseId: string) => void
}

export function ExercisePickerView({
  onBack,
  onSelectExercise,
}: ExercisePickerViewProps) {
  const { logs, customExercises } = useAppData()
  const { t, lang } = useI18n()
  const [tab, setTab] = useState<PickerTab>('most-used')
  const [query, setQuery] = useState('')
  const [infoId, setInfoId] = useState<string | null>(null)

  const catalog = useMemo(
    () => getAllExercises(false),
    [customExercises, lang],
  )
  const usageList = useMemo(() => computeMostTrainedExercises(logs), [logs])
  const usageMap = useMemo(
    () => new Map(usageList.map((u) => [u.exerciseId, u])),
    [usageList],
  )

  const filteredExercises = useMemo(() => {
    const base: ExerciseDefinition[] =
      tab === 'most-used'
        ? usageList
            .map((u) => catalog.find((ex) => ex.id === u.exerciseId))
            .filter((ex): ex is ExerciseDefinition => Boolean(ex))
        : [...catalog].sort((a, b) => a.name.localeCompare(b.name))

    if (!query.trim()) return base
    return base.filter((ex) => matchesExerciseQuery(ex, query))
  }, [tab, query, usageList, catalog])

  return (
    <div className="space-y-4">
      {/* Header fidèle à pasted-image-14-17-17 */}
      <header className="flex items-center gap-2.5 pt-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={t('Retour', 'Back')}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-[#18181b] text-white active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="bento-surface flex flex-1 items-center gap-2 rounded-full px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-zinc-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('Rechercher un exercice…', 'Search an exercise…')}
            className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t('Effacer', 'Clear')}
              className="text-zinc-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      <SegmentedControl
        layoutId="exercise-picker-tab"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'most-used', label: t('Les plus utilisés', 'Most used') },
          { value: 'all', label: t('Tous les exercices', 'All exercises') },
        ]}
      />

      {/* Liste Bento épurée avec ? info à droite */}
      <div className="bento-surface divide-y divide-white/[0.06] overflow-hidden rounded-[var(--radius-bento)]">
        {filteredExercises.length === 0 ? (
          <p className="p-6 text-center text-sm text-zinc-500">
            {t('Aucun exercice trouvé.', 'No exercise found.')}
          </p>
        ) : (
          filteredExercises.map((ex) => {
            const usage = usageMap.get(ex.id)
            const showInfo = infoId === ex.id
            return (
              <div key={ex.id}>
                <div className="flex items-center justify-between gap-2 px-4 py-3.5 transition-colors hover:bg-white/[0.02]">
                  <button
                    type="button"
                    onClick={() => onSelectExercise(ex.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-[14px] font-medium text-white">
                      {ex.name}
                    </p>
                    {usage && (
                      <p className="text-[11px] text-zinc-500 tabular-nums">
                        {usage.sessionsCount}{' '}
                        {t(
                          `séance${usage.sessionsCount > 1 ? 's' : ''}`,
                          `workout${usage.sessionsCount !== 1 ? 's' : ''}`,
                        )}{' '}
                        · {t('Record', 'PR')} {usage.bestWeightKg} kg
                      </p>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoId(showInfo ? null : ex.id)}
                    aria-label={t(`Infos ${ex.name}`, `Info ${ex.name}`)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:text-white"
                  >
                    <HelpCircle className="h-4 w-4" />
                  </button>
                </div>

                {showInfo && (
                  <div className="border-t border-white/[0.04] bg-black/45 px-4 py-2.5 text-xs text-zinc-400">
                    <span className="font-medium text-zinc-200">
                      {t('Muscles principaux : ', 'Primary muscles: ')}
                    </span>
                    {ex.primaryMuscles
                      .map((m) => getMuscleLabel(m, lang))
                      .join(', ')}
                    {ex.secondaryMuscles.length > 0 && (
                      <>
                        {' · '}
                        <span className="font-medium text-zinc-300">
                          {t('Secondaires : ', 'Secondary: ')}
                        </span>
                        {ex.secondaryMuscles
                          .map((m) => getMuscleLabel(m, lang))
                          .join(', ')}
                      </>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
