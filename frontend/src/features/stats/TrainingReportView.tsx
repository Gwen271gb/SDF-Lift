import { useI18n } from '@/lib/i18n'
import { useMemo, useState } from 'react'
import { Award, Trophy } from 'lucide-react'
import { BentoBox } from '@/components/ui/BentoBox'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import {
  computeMonthlyReport,
  computeYearlyReport,
  formatDeltaLabel,
  formatDurationMinutes,
  getAvailableReportMonths,
  getAvailableReportYears,
} from '@/lib/statsEngine'
import { cn, formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import { PageHeader } from '@/components/ui/PageHeader'

type ReportMode = 'month' | 'year'

interface TrainingReportViewProps {
  onBack: () => void
}

export function TrainingReportView({ onBack }: TrainingReportViewProps) {
  const { logs } = useAppData()
  const { t, lang } = useI18n()
  const [mode, setMode] = useState<ReportMode>('month')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const months = useMemo(() => getAvailableReportMonths(logs), [logs, lang])
  const years = useMemo(() => getAvailableReportYears(logs), [logs])
  const [selectedMonth, setSelectedMonth] = useState(
    () => months[0]?.key ?? '2026-11',
  )
  const [selectedYear, setSelectedYear] = useState(
    () => years[0] ?? new Date().getFullYear(),
  )

  const report = useMemo(
    () =>
      mode === 'month'
        ? computeMonthlyReport(logs, selectedMonth)
        : computeYearlyReport(logs, selectedYear),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [logs, mode, selectedMonth, selectedYear, lang],
  )

  const kpiCards = [
    {
      label: t('Séances', 'Workouts'),
      value: `${report.current.workouts}`,
      delta: formatDeltaLabel(
        report.current.workouts,
        report.previous.workouts,
      ),
    },
    {
      label: t('Poids soulevé', 'Weight lifted'),
      value: `${formatFrenchNumber(report.current.liftedKg)} kg`,
      delta: formatDeltaLabel(
        report.current.liftedKg,
        report.previous.liftedKg,
        ' kg',
      ),
    },
    {
      label: t('Séries', 'Sets'),
      value: formatFrenchNumber(report.current.sets),
      delta: formatDeltaLabel(report.current.sets, report.previous.sets),
    },
    {
      label: t('Répétitions', 'Reps'),
      value: formatFrenchNumber(report.current.reps),
      delta: formatDeltaLabel(report.current.reps, report.previous.reps),
    },
    {
      label: t('Charge max', 'Max weight'),
      value: `${report.current.heaviestKg} kg`,
      delta: formatDeltaLabel(
        report.current.heaviestKg,
        report.previous.heaviestKg,
        ' kg',
      ),
    },
    {
      label: t('Temps total', 'Total time'),
      value: formatDurationMinutes(report.current.durationMinutes),
      delta: formatDeltaLabel(
        report.current.durationMinutes,
        report.previous.durationMinutes,
        'm',
      ),
    },
  ]

  const elephants = Math.max(
    1,
    Math.round(report.current.liftedKg / 5000),
  )

  return (
    <div className="space-y-4">
      <PageHeader
        title={
          mode === 'month'
            ? t('Rapport mensuel', 'Monthly report')
            : t('Rapport annuel', 'Yearly report')
        }
        subtitle={
          mode === 'month'
            ? t('Comparatif vs mois précédent & temps forts', 'Comparison vs previous month & highlights')
            : t('Comparatif vs année précédente & temps forts', 'Comparison vs previous year & highlights')
        }
        onBack={onBack}
        backLabel={t('Retour aux statistiques', 'Back to stats')}
      />

      <SegmentedControl
        options={[
          { value: 'month', label: t('Mensuel', 'Monthly') },
          { value: 'year', label: t('Annuel', 'Yearly') },
        ]}
        value={mode}
        onChange={setMode}
        layoutId="training-report-mode"
      />

      {/* Sélecteur de période (mois ou année) */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {mode === 'month'
          ? months.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setSelectedMonth(m.key)}
                className={cn(
                  'shrink-0 rounded-full border px-3.5 py-1.5 text-body-small font-semibold transition-colors',
                  selectedMonth === m.key
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-outline-variant/50 bg-surface-container text-on-surface-variant',
                )}
              >
                {m.label}
              </button>
            ))
          : years.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setSelectedYear(y)}
                className={cn(
                  'shrink-0 rounded-full border px-3.5 py-1.5 text-body-small font-semibold transition-colors tabular-nums',
                  selectedYear === y
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-outline-variant/50 bg-surface-container text-on-surface-variant',
                )}
              >
                {y}
              </button>
            ))}
      </div>

      {/* Bilan chiffré + Deltas N vs N-1 */}
      <BentoBox span={2} className="space-y-3.5 p-4">
        <div className="flex items-center justify-between">
          <p className="text-body-large font-bold text-on-surface">{report.label}</p>
          <span className="flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-1 text-body-small font-semibold text-success tabular-nums">
            <Award className="h-3.5 w-3.5" />
            {report.prsHitCount} PR{report.prsHitCount > 1 ? 's' : ''}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {kpiCards.map((item) => (
            <div
              key={item.label}
              className="rounded-2xl bg-surface-container-lowest/40 px-3 py-2.5"
            >
              <p className="text-label-small text-outline">{item.label}</p>
              <p className="mt-0.5 text-body-large font-bold text-on-surface tabular-nums">
                {item.value}
              </p>
              <p
                className={cn(
                  'mt-0.5 text-label-small font-medium tabular-nums',
                  item.delta.neutral
                    ? 'text-outline'
                    : item.delta.positive
                      ? 'text-success'
                      : 'text-error',
                )}
              >
                {item.delta.label}
              </p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-outline-variant/50 bg-on-surface/[0.03] px-3.5 py-2.5 text-body-small text-on-surface-variant">
          {lang === 'en' ? (
            <>
              Equivalent tonnage lifted {mode === 'month' ? 'this month' : 'this year'}: about{' '}
              <strong className="text-on-surface">{elephants} adult elephants</strong>{' '}
              ({(report.current.liftedKg / 1000).toFixed(1)} tonnes).
            </>
          ) : (
            <>
              Équivalent tonnage soulevé {mode === 'month' ? 'ce mois-ci' : 'cette année'} : environ{' '}
              <strong className="text-on-surface">{elephants} éléphants adultes</strong>{' '}
              ({(report.current.liftedKg / 1000).toFixed(1)} tonnes).
            </>
          )}
        </div>
      </BentoBox>

      {/* Top 5 exercices du mois */}
      <BentoBox span={2} className="space-y-3 p-4">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-warning" />
          <p className="text-body-large font-semibold text-on-surface">
            {t('Exercices les plus pratiqués', 'Most trained exercises')}
          </p>
        </div>
        <div className="space-y-2">
          {report.topExercises.map((ex, idx) => (
            <div
              key={ex.exerciseId}
              className="flex items-center justify-between rounded-2xl bg-surface-container-lowest/35 px-3 py-2.5 text-body-small"
            >
              <div className="flex min-w-0 items-center gap-2.5 pr-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-on-surface/[0.08] font-bold text-on-surface">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-on-surface">{ex.name}</p>
                  <p className="text-label-small text-outline tabular-nums">
                    {lang === 'en'
                      ? `${ex.sessions} workout${ex.sessions > 1 ? 's' : ''} · ${ex.sets} sets`
                      : `${ex.sessions} séance${ex.sessions > 1 ? 's' : ''} · ${ex.sets} séries`}
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-semibold text-on-surface tabular-nums">
                {formatFrenchNumber(ex.volumeKg)} kg
              </span>
            </div>
          ))}
        </div>
      </BentoBox>

      {/* Répartition couleurs du mois */}
      {report.colorBreakdown.length > 0 && (
        <BentoBox span={2} className="space-y-2.5 p-4">
          <p className="text-body-large font-semibold text-on-surface">
            {mode === 'month'
              ? t('Types de séances du mois', 'Workout types this month')
              : t("Types de séances de l'année", 'Workout types this year')}
          </p>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-on-surface/[0.06]">
            {report.colorBreakdown.map((c) => (
              <div
                key={c.colorId}
                style={{ width: `${c.percentage}%`, backgroundColor: c.hex }}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {report.colorBreakdown.map((c) => (
              <span
                key={c.colorId}
                className="flex items-center gap-1.5 rounded-full bg-surface-container-lowest/40 px-2.5 py-1 text-label-small text-on-surface-variant"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: c.hex }}
                />
                {c.tag} ({c.workoutsCount})
              </span>
            ))}
          </div>
        </BentoBox>
      )}
    </div>
  )
}
