import { useMemo, useState } from 'react'
import { ChevronRight, Trophy } from 'lucide-react'
import { BentoBox } from '@/components/ui/BentoBox'
import {
  getAllExercises,
  matchesExerciseQuery,
} from '@/data/exerciseCatalog'
import { useI18n } from '@/lib/i18n'
import { computeExerciseStats } from '@/lib/statsEngine'
import { useAppData } from '@/store/AppDataContext'
import { PageHeader } from '@/components/ui/PageHeader'
import { IconButton } from '@/components/ui/IconButton'
import { SearchField } from '@/components/ui/SearchField'
import { NumberInput } from '../../../../src/components/ui/NumberInput'

interface My1RMsViewProps {
  onBack: () => void
  onOpenExercise: (exerciseId: string) => void
}

const PCT_STEPS = [95, 90, 85, 80, 75, 70, 65]

export function My1RMsView({ onBack, onOpenExercise }: My1RMsViewProps) {
  const { logs, manual1RMs, setManual1RM, settings, referenceNow } =
    useAppData()
  const { t } = useI18n()
  const [search, setSearch] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const rows = useMemo(() => {
    return getAllExercises()
      .map((ex) => {
        const stats = computeExerciseStats(logs, ex.id, referenceNow)
        const manual = manual1RMs[ex.id]
        const effective1RM = manual ?? stats.best1RM
        return {
          ex,
          estimated1RM: stats.best1RM,
          manual1RM: manual,
          effective1RM,
          sessionsCount: stats.sessionsCount,
        }
      })
      .filter(
        (r) =>
          (r.sessionsCount > 0 || r.manual1RM !== undefined) &&
          matchesExerciseQuery(r.ex, search),
      )
      .sort((a, b) => b.effective1RM - a.effective1RM)
  }, [logs, manual1RMs, search, referenceNow])

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('Mes 1RM', 'My 1RMs')}
        subtitle={
          <>
            {t('Formule :', 'Formula:')}{' '}
            {settings.oneRmFormula === 'brzycki' ? 'Brzycki' : 'Epley'} ·{' '}
            {t('référence manuelle éditable', 'editable manual override')}
          </>
        }
        onBack={onBack}
      />

      <SearchField
        value={search}
        onChange={setSearch}
        placeholder={t('Rechercher un exercice…', 'Search an exercise…')}
      />

      {rows.length === 0 ? (
        <BentoBox span={2} className="space-y-3 p-6 text-center text-sm text-zinc-500">
          <p>
            {search.trim()
              ? t(
                  `Aucun 1RM trouvé pour « ${search.trim()} ».`,
                  `No 1RM found for "${search.trim()}".`,
                )
              : t('Aucun 1RM enregistré pour le moment.', 'No 1RM recorded yet.')}
          </p>
          {search.trim() && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="rounded-full bg-white/[0.1] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/[0.16]"
            >
              {t('Effacer la recherche', 'Clear search')}
            </button>
          )}
        </BentoBox>
      ) : (
        <div className="space-y-2.5">
          {rows.map((row) => {
            const isOpen = expandedId === row.ex.id
            return (
              <BentoBox key={row.ex.id} span={2} className="space-y-3 p-4">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setExpandedId(isOpen ? null : row.ex.id)
                    }
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-[14px] font-semibold text-white">
                      {row.ex.name}
                    </p>
                    <p className="text-[11px] text-zinc-500 tabular-nums">
                      {t('Estimé :', 'Estimated:')} {row.estimated1RM} kg
                      {row.manual1RM
                        ? ` · ${t('Manuel :', 'Manual:')} ${row.manual1RM} kg`
                        : ''}
                    </p>
                  </button>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="flex items-center gap-1 rounded-full bg-white/[0.08] px-2.5 py-1 text-xs font-bold text-white tabular-nums">
                      <Trophy className="h-3 w-3 text-amber-300" />
                      {row.effective1RM} kg
                    </span>
                    <IconButton
                      variant="outline"
                      size="sm"
                      icon={ChevronRight}
                      label={t(`Ouvrir ${row.ex.name}`, `Open ${row.ex.name}`)}
                      onClick={() => onOpenExercise(row.ex.id)}
                    />
                  </div>
                </div>

                {isOpen && (
                  <div className="space-y-3 border-t border-white/[0.06] pt-3 text-xs">
                    <label className="flex items-center justify-between rounded-2xl bg-black/45 px-3 py-2">
                      <span className="text-zinc-400">
                        {t('1RM manuel (prioritaire)', 'Manual 1RM (takes priority)')}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <NumberInput
                          placeholder={`${row.estimated1RM}`}
                          value={row.manual1RM}
                          onValueChange={(v) => setManual1RM(row.ex.id, v ? v : null)}
                          className="w-16 rounded-lg bg-white/[0.06] px-2 py-1 text-right font-bold text-white tabular-nums outline-none"
                        />
                        <span className="text-zinc-500">kg</span>
                      </div>
                    </label>

                    <div className="grid grid-cols-4 gap-1.5 text-center tabular-nums">
                      {PCT_STEPS.map((pct) => (
                        <div
                          key={pct}
                          className="rounded-xl bg-black/35 px-2 py-1.5"
                        >
                          <p className="text-[10px] text-zinc-500">{pct}%</p>
                          <p className="font-semibold text-white">
                            {Math.round(((row.effective1RM * pct) / 100) * 2) /
                              2}{' '}
                            kg
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </BentoBox>
            )
          })}
        </div>
      )}
    </div>
  )
}
