import { useI18n } from '@/lib/i18n'
import { useMemo, useState } from 'react'
import { ArrowLeft, Search, Sparkles, X } from 'lucide-react'
import { BentoBox } from '@/components/ui/BentoBox'
import { getWorkoutColorHex } from '@/data/workoutColors'
import { computeAllPrHits } from '@/lib/statsEngine'
import { cn } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'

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
      <header className="flex items-center gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={t('Retour', 'Back')}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-[#18181b] text-white active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-[21px] font-bold tracking-tight text-white">
            PR Hits
          </h1>
          <p className="text-xs text-zinc-500">
            {t('Répertoire chronologique de tous tes records personnels', 'Chronological list of all your personal records')}
          </p>
        </div>
      </header>

      <div className="bento-surface flex items-center gap-2 rounded-full px-3.5 py-2.5">
        <Search className="h-4 w-4 text-zinc-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('Rechercher un exercice ou une séance…', 'Search an exercise or workout…')}
          className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="text-zinc-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Filtres */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setOnlyImprovements((v) => !v)}
          className={cn(
            'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
            onlyImprovements
              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
              : 'border-white/[0.08] bg-[#141416] text-zinc-400',
          )}
        >
          {onlyImprovements
            ? t('Nouveaux PRs uniquement', 'New PRs only')
            : t('Inclure 1ers records', 'Include first records')}
        </button>

        <button
          type="button"
          onClick={() => setYearFilter('all')}
          className={cn(
            'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold',
            yearFilter === 'all'
              ? 'bg-white text-black'
              : 'border border-white/[0.08] bg-[#141416] text-zinc-400',
          )}
        >
          {t('Toutes années', 'All years')}
        </button>

        {years.map((yr) => (
          <button
            key={yr}
            type="button"
            onClick={() => setYearFilter(yr)}
            className={cn(
              'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold tabular-nums',
              yearFilter === yr
                ? 'bg-white text-black'
                : 'border border-white/[0.08] bg-[#141416] text-zinc-400',
            )}
          >
            {yr}
          </button>
        ))}
      </div>

      {filteredHits.length === 0 ? (
        <BentoBox span={2} className="p-6 text-center text-sm text-zinc-500">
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
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <p className="truncate text-[14px] font-semibold text-white">
                    {hit.exerciseName}
                  </p>
                </div>
                <p className="truncate text-xs text-zinc-500">
                  {hit.dateLabel} · {hit.workoutTitle}
                </p>
              </div>

              <div className="shrink-0 text-right tabular-nums">
                <p className="text-[14px] font-bold text-white">
                  {hit.valueLabel}
                </p>
                {hit.gainLabel ? (
                  <p className="text-[11px] font-semibold text-emerald-400">
                    {hit.gainLabel}
                  </p>
                ) : (
                  <p className="text-[11px] text-zinc-500">{t('1er record', '1st record')}</p>
                )}
              </div>
            </BentoBox>
          ))}
        </div>
      )}
    </div>
  )
}
