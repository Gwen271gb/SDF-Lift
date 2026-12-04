import { useMemo, useState } from 'react'
import { ArrowLeft, ChevronRight, Search, Trophy, X } from 'lucide-react'
import { BentoBox } from '@/components/ui/BentoBox'
import {
  getAllExercises,
  matchesExerciseQuery,
} from '@/data/exerciseCatalog'
import { useI18n } from '@/lib/i18n'
import { computeExerciseStats } from '@/lib/statsEngine'
import { useAppData } from '@/store/AppDataContext'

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
            {t('Mes 1RM', 'My 1RMs')}
          </h1>
          <p className="text-xs text-zinc-500">
            {t('Formule :', 'Formula:')}{' '}
            {settings.oneRmFormula === 'brzycki' ? 'Brzycki' : 'Epley'} ·{' '}
            {t('référence manuelle éditable', 'editable manual override')}
          </p>
        </div>
      </header>

      <div className="bento-surface flex items-center gap-2 rounded-full px-3.5 py-2.5">
        <Search className="h-4 w-4 text-zinc-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('Rechercher un exercice…', 'Search an exercise…')}
          className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 outline-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="text-zinc-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <BentoBox span={2} className="p-6 text-center text-sm text-zinc-500">
          {t('Aucun 1RM enregistré pour le moment.', 'No 1RM recorded yet.')}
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
                    <button
                      type="button"
                      onClick={() => onOpenExercise(row.ex.id)}
                      aria-label={t(`Ouvrir ${row.ex.name}`, `Open ${row.ex.name}`)}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-zinc-400 hover:text-white"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="space-y-3 border-t border-white/[0.06] pt-3 text-xs">
                    <label className="flex items-center justify-between rounded-2xl bg-black/45 px-3 py-2">
                      <span className="text-zinc-400">
                        {t('1RM manuel (prioritaire)', 'Manual 1RM (takes priority)')}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          step="0.5"
                          placeholder={`${row.estimated1RM}`}
                          value={row.manual1RM ?? ''}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value)
                            setManual1RM(
                              row.ex.id,
                              Number.isFinite(v) && v > 0 ? v : null,
                            )
                          }}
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
