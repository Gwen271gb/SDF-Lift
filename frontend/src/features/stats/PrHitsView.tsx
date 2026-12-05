import { useI18n } from '@/lib/i18n'
import { useMemo, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { WorkoutAvatar } from '@/components/workout/WorkoutAvatar'
import { BentoBox } from '@/components/ui/BentoBox'
import { computeAllPrHits } from '@/lib/statsEngine'
import { useAppData } from '@/store/AppDataContext'
import { PageHeader } from '@/components/ui/PageHeader'
import { SearchField } from '@/components/ui/SearchField'
import { Chip } from '@/components/ui/Chip'

interface PrHitsViewProps {
  onBack: () => void
  onSelectExercise: (exerciseId: string) => void
}

export function PrHitsView({ onBack, onSelectExercise }: PrHitsViewProps) {
  const { logs } = useAppData()
  const { t, lang } = useI18n()
  const [query, setQuery] = useState('')
  const [onlyImprovements, setOnlyImprovements] = useState(true)
  const [yearFilter, setYearFilter] = useState<number | 'all'>('all')

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const allHits = useMemo(() => computeAllPrHits(logs), [logs, lang])

  const years = useMemo(() => {
    const yrs = new Set<number>()
    for (const h of allHits) yrs.add(h.year)
    return Array.from(yrs).sort((a, b) => b - a)
  }, [allHits])

  const filteredHits = useMemo(() => {
    const q = query.trim().toLowerCase()
    return allHits.filter((h) => {
      if (onlyImprovements && h.isBaseline) return false
      if (yearFilter !== 'all' && h.year !== yearFilter) return false
      if (!q) return true
      return (
        h.exerciseName.toLowerCase().includes(q) ||
        h.workoutTitle.toLowerCase().includes(q)
      )
    })
  }, [allHits, onlyImprovements, yearFilter, query])

  return (
    <div className="space-y-4">
      <PageHeader
        title="PR Hits"
        subtitle={t('Répertoire chronologique de tous tes records personnels', 'Chronological list of all your personal records')}
        onBack={onBack}
      />

      <SearchField
        value={query}
        onChange={setQuery}
        placeholder={t('Rechercher un exercice ou une séance…', 'Search an exercise or workout…')}
      />

      {/* Filtres */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
        <Chip
          tone="success"
          selected={onlyImprovements}
          onClick={() => setOnlyImprovements((v) => !v)}
        >
          {onlyImprovements
            ? t('Nouveaux PRs uniquement', 'New PRs only')
            : t('Inclure 1ers records', 'Include first records')}
        </Chip>

        <Chip
          selected={yearFilter === 'all'}
          className="font-semibold"
          onClick={() => setYearFilter('all')}
        >
          {t('Toutes années', 'All years')}
        </Chip>

        {years.map((yr) => (
          <Chip
            selected={yearFilter === yr}
            className="font-semibold tabular-nums"
            key={yr}
            onClick={() => setYearFilter(yr)}
          >
            {yr}
          </Chip>
        ))}
      </div>

      {filteredHits.length === 0 ? (
        <BentoBox span={2} className="p-6 text-center text-body-medium text-outline">
          {t('Aucun PR Hit trouvé pour ce filtre.', 'No PR hits found for this filter.')}
        </BentoBox>
      ) : (
        <div className="space-y-2.5">
          {filteredHits.map((hit) => (
            <BentoBox
              key={hit.id}
              span={2}
              onClick={() => onSelectExercise(hit.exerciseId)}
              className="state-layer flex items-center justify-between gap-3 rounded-[28px] p-3 pr-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <WorkoutAvatar shapeKey={hit.workoutTitle} name={hit.workoutTitle} colorId={hit.colorId} size="sm" />
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 truncate text-title-small-emphasized text-on-surface">
                    <Sparkles className="h-4 w-4 shrink-0 text-tertiary" />
                    <span className="truncate">{hit.exerciseName}</span>
                  </p>
                  <p className="truncate text-body-small text-on-surface-variant">
                    {hit.dateLabel} · {hit.workoutTitle}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right tabular-nums">
                <p className="text-title-medium-emphasized text-on-surface">
                  {hit.valueLabel}
                </p>
                {hit.gainLabel ? (
                  <p className="mt-0.5 inline-block rounded-full bg-success-container px-2 py-0.5 text-label-medium-emphasized text-on-success-container">
                    {hit.gainLabel}
                  </p>
                ) : (
                  <p className="text-label-small text-outline">{t('1er record', '1st record')}</p>
                )}
              </div>
            </BentoBox>
          ))}
        </div>
      )}
    </div>
  )
}
