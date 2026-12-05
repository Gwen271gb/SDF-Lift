import { useI18n } from '@/lib/i18n'
import { useMemo, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { BentoBox } from '@/components/ui/BentoBox'
import { getWorkoutColorHex } from '@/data/workoutColors'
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
              accentColor={getWorkoutColorHex(hit.colorId)}
              onClick={() => onSelectExercise(hit.exerciseId)}
              className="flex items-center justify-between gap-3 py-3 pr-4 pl-5"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-success" />
                  <p className="truncate text-body-medium font-semibold text-on-surface">
                    {hit.exerciseName}
                  </p>
                </div>
                <p className="truncate text-body-small text-outline">
                  {hit.dateLabel} · {hit.workoutTitle}
                </p>
              </div>

              <div className="shrink-0 text-right tabular-nums">
                <p className="text-body-medium font-bold text-on-surface">
                  {hit.valueLabel}
                </p>
                {hit.gainLabel ? (
                  <p className="text-label-small font-semibold text-success">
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
