import { useMemo, useState } from 'react'
import { ArrowLeft, HelpCircle } from 'lucide-react'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import {
  getAllExercises,
  getMuscleLabel,
  matchesExerciseQuery,
} from '@/data/exerciseCatalog'
import { useI18n } from '@/lib/i18n'
import { GrowingList } from '@/lib/growingList'
import { markPageMotion, usePageMotionOnMount } from '@/lib/pageMotion'
import { computeMostTrainedExercises } from '@/lib/statsEngine'
import { useAppData } from '@/store/AppDataContext'
import type { ExerciseDefinition } from '@/types/workout'
import { IconButton } from '@/components/ui/IconButton'
import { SearchField } from '@/components/ui/SearchField'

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
  usePageMotionOnMount()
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
        <IconButton
          icon={ArrowLeft}
          label={t('Retour', 'Back')}
          onClick={() => {
            markPageMotion('back')
            onBack()
          }}
        />

        <SearchField
          value={query}
          onChange={setQuery}
          placeholder={t('Rechercher un exercice…', 'Search an exercise…')}
          className="flex-1"
        />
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
      <div className="m3-list">
        {filteredExercises.length === 0 ? (
          <p className="p-6 text-center text-body-medium text-outline">
            {t('Aucun exercice trouvé.', 'No exercise found.')}
          </p>
        ) : (
          <GrowingList items={filteredExercises} render={(ex) => {
            const usage = usageMap.get(ex.id)
            const showInfo = infoId === ex.id
            return (
              <div key={ex.id}>
                <div className="flex items-center justify-between gap-2 px-4 py-3.5 transition-colors hover:bg-on-surface/[0.02]">
                  <button
                    type="button"
                    onClick={() => onSelectExercise(ex.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-body-medium font-medium text-on-surface">
                      {ex.name}
                    </p>
                    {usage && (
                      <p className="text-label-small text-outline tabular-nums">
                        {usage.sessionsCount}{' '}
                        {t(
                          `séance${usage.sessionsCount > 1 ? 's' : ''}`,
                          `workout${usage.sessionsCount !== 1 ? 's' : ''}`,
                        )}{' '}
                        · {t('Record', 'PR')} {usage.bestWeightKg} kg
                      </p>
                    )}
                  </button>
                  <IconButton
                    variant="standard"
                    size="sm"
                    icon={HelpCircle}
                    label={t(`Infos ${ex.name}`, `Info ${ex.name}`)}
                    onClick={() => setInfoId(showInfo ? null : ex.id)}
                  />
                </div>

                {showInfo && (
                  <div className="border-t border-outline-variant/50 bg-surface-container-lowest/45 px-4 py-2.5 text-body-small text-on-surface-variant">
                    <span className="font-medium text-on-surface">
                      {t('Muscles principaux : ', 'Primary muscles: ')}
                    </span>
                    {ex.primaryMuscles
                      .map((m) => getMuscleLabel(m, lang))
                      .join(', ')}
                    {ex.secondaryMuscles.length > 0 && (
                      <>
                        {' · '}
                        <span className="font-medium text-on-surface-variant">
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
          }} />
        )}
      </div>
    </div>
  )
}
