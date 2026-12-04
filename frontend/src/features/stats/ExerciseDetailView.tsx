import { useMemo, useState } from 'react'
import { ArrowLeft, LineChart, Trophy } from 'lucide-react'
import { BentoBarChart } from '@/components/charts/BentoBarChart'
import { BentoLineChart } from '@/components/charts/BentoLineChart'
import {
  BentoRepMaxLadder,
  StrengthStandardGauge,
} from '@/components/charts/BentoRepMaxLadder'
import { BentoScatterChart } from '@/components/charts/BentoScatterChart'
import { ChartPinButton } from '@/components/charts/ChartPinButton'
import { BentoBox } from '@/components/ui/BentoBox'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import {
  EXERCISE_CATALOG,
  getExerciseById,
  getMuscleLabel,
} from '@/data/exerciseCatalog'
import { getWorkoutColorHex } from '@/data/workoutColors'
import {
  StrengthLogBodySvg,
  type BodyMuscleId,
} from '@/features/stats/StrengthLogBodySvg'
import { useI18n } from '@/lib/i18n'
import {
  computeExerciseHistory,
  computeExerciseRecordsTable,
  computeExerciseStats,
  estimateOneRepMax,
} from '@/lib/statsEngine'
import { cn, formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'

export type ExerciseDetailTab = 'about' | 'records' | 'stats' | 'history'
type RecordMode = 'weight' | 'reps'
type VolumeMode = 'volumeKg' | 'totalSets' | 'totalReps'

interface ExerciseDetailViewProps {
  exerciseId: string
  initialTab?: ExerciseDetailTab
  onBack: () => void
}

const TABS: Array<{ id: ExerciseDetailTab; labelFr: string; labelEn: string }> = [
  { id: 'about', labelFr: 'À propos', labelEn: 'About' },
  { id: 'records', labelFr: 'Records', labelEn: 'Records' },
  { id: 'stats', labelFr: 'Statistiques', labelEn: 'Statistics' },
  { id: 'history', labelFr: 'Historique', labelEn: 'History' },
]

export function ExerciseDetailView({
  exerciseId,
  initialTab = 'stats',
  onBack,
}: ExerciseDetailViewProps) {
  const { logs, bodyweightKg, referenceNow } = useAppData()
  const { t, lang, isEn } = useI18n()
  const [activeTab, setActiveTab] = useState<ExerciseDetailTab>(initialTab)
  const [recordMode, setRecordMode] = useState<RecordMode>('reps')
  const [yearFilter, setYearFilter] = useState<number | 'all'>('all')
  const [volumeMode, setVolumeMode] = useState<VolumeMode>('volumeKg')

  const def = getExerciseById(exerciseId) ?? EXERCISE_CATALOG[0]

  const stats = useMemo(
    () => computeExerciseStats(logs, def.id, referenceNow),
    [logs, def.id, referenceNow],
  )

  const history = useMemo(
    () => computeExerciseHistory(logs, def.id),
    [logs, def.id],
  )

  const availableYears = useMemo(() => {
    const yrs = new Set<number>()
    for (const h of history) yrs.add(new Date(h.dateIso).getFullYear())
    return Array.from(yrs).sort((a, b) => b - a)
  }, [history])

  const recordRows = useMemo(
    () => computeExerciseRecordsTable(logs, def.id, recordMode, yearFilter),
    [logs, def.id, recordMode, yearFilter],
  )

  const getMuscleFill = (m: BodyMuscleId) => {
    if (def.primaryMuscles.includes(m)) return '#df423a'
    if (def.secondaryMuscles.includes(m)) return '#f2b8b5'
    return '#9ca2ae'
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 pt-2">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label={t('Retour', 'Back')}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-[#18181b] text-white active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="truncate text-[19px] font-bold tracking-tight text-white">
            {def.name}
          </h1>
        </div>

        <ChartPinButton
          kind="exercise-1rm"
          exerciseId={def.id}
          title={`${def.name} · ${t('1RM estimé', 'Estimated 1RM')}`}
          subtitle={t('Progression du 1RM estimé (Epley)', 'Estimated 1RM progression (Epley)')}
        />
      </header>

      {/* Onglets horizontaux fidèles à pasted-image-14-17-19 */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {TABS.map((tab) => {
          const active = tab.id === activeTab
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors',
                active
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white',
              )}
            >
              {isEn ? tab.labelEn : tab.labelFr}
            </button>
          )
        })}
      </div>

      {/* ONGLET RECORDS (pasted-image-14-17-19) */}
      {activeTab === 'records' && (
        <div className="space-y-3.5">
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <SegmentedControl
                layoutId="exercise-record-mode"
                value={recordMode}
                onChange={setRecordMode}
                options={[
                  { value: 'weight', label: t('Poids', 'Weight') },
                  { value: 'reps', label: 'Reps' },
                ]}
              />
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('stats')}
              aria-label={t('Voir les courbes', 'View charts')}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-[#18181b] text-zinc-200 hover:text-white active:scale-90"
            >
              <LineChart className="h-4 w-4" />
            </button>
          </div>

          {/* Pilules PR / Année */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setYearFilter('all')}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
                yearFilter === 'all'
                  ? 'bg-white text-black'
                  : 'border border-white/[0.08] bg-[#141416] text-zinc-400',
              )}
            >
              {t('PR (Tous)', 'PR (All)')}
            </button>
            {availableYears.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setYearFilter(yr)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-semibold tabular-nums transition-colors',
                  yearFilter === yr
                    ? 'bg-white text-black'
                    : 'border border-white/[0.08] bg-[#141416] text-zinc-400',
                )}
              >
                {yr}
              </button>
            ))}
          </div>

          {recordRows.length === 0 ? (
            <BentoBox span={2} className="p-6 text-center text-sm text-zinc-500">
              {t('Aucun record enregistré pour cette sélection.', 'No records for this selection.')}
            </BentoBox>
          ) : (
            <BentoBox span={2} className="divide-y divide-white/[0.06] p-0">
              {recordRows.map((row) => (
                <div
                  key={`${recordMode}-${row.primaryValue}`}
                  className="flex items-center justify-between px-4 py-3 text-sm tabular-nums"
                >
                  <div className="flex items-center gap-4">
                    <span className="min-w-[68px] font-semibold text-white">
                      {recordMode === 'reps'
                        ? `${row.primaryValue} Rep${row.primaryValue > 1 ? 's' : ''}`
                        : `${row.primaryValue} kg`}
                    </span>
                    <span className="font-bold text-white">
                      {recordMode === 'reps' ? (
                        <>
                          {row.secondaryValue}{' '}
                          <span className="text-xs font-normal text-zinc-400">
                            kg
                          </span>
                        </>
                      ) : (
                        <>
                          {row.secondaryValue}{' '}
                          <span className="text-xs font-normal text-zinc-400">
                            rep{row.secondaryValue > 1 ? 's' : ''}
                          </span>
                        </>
                      )}
                    </span>
                    {row.isCurrentPR && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        PR
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-zinc-500">{row.dateLabel}</span>
                </div>
              ))}
            </BentoBox>
          )}
        </div>
      )}

      {/* ONGLET STATISTIQUES */}
      {activeTab === 'stats' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <BentoBox className="p-3.5">
              <p className="text-[11px] text-zinc-500">{t('1RM Estimé', 'Estimated 1RM')}</p>
              <p className="mt-1 text-[20px] font-bold text-white tabular-nums">
                {stats.best1RM > 0 ? stats.best1RM : '—'}
                <span className="ml-0.5 text-xs font-normal text-zinc-400">
                  kg
                </span>
              </p>
            </BentoBox>
            <BentoBox className="p-3.5">
              <p className="text-[11px] text-zinc-500">{t('Max soulevé', 'Heaviest lift')}</p>
              <p className="mt-1 text-[20px] font-bold text-white tabular-nums">
                {stats.bestWeightKg > 0 ? stats.bestWeightKg : '—'}
                <span className="ml-0.5 text-xs font-normal text-zinc-400">
                  kg
                </span>
              </p>
            </BentoBox>
            <BentoBox className="p-3.5">
              <p className="text-[11px] text-zinc-500">{t('Séances', 'Workouts')}</p>
              <p className="mt-1 text-[20px] font-bold text-white tabular-nums">
                {stats.sessionsCount}
              </p>
            </BentoBox>
          </div>

          {stats.sessionsCount === 0 ? (
            <BentoBox span={2} className="p-6 text-center text-sm text-zinc-500">
              {t('Aucune série enregistrée pour cet exercice.', 'No sets recorded for this exercise.')}
            </BentoBox>
          ) : (
            <>
              <BentoBox span={2} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[15px] font-semibold text-white">
                      {t('1RM estimé (Epley)', 'Estimated 1RM (Epley)')}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {t('Record estimé :', 'Estimated record:')} {stats.best1RM} kg
                    </p>
                  </div>
                  <ChartPinButton
                    kind="exercise-1rm"
                    exerciseId={def.id}
                    title={`${def.name} · ${t('1RM estimé', 'Estimated 1RM')}`}
                    subtitle={t('Progression du 1RM estimé (Epley)', 'Estimated 1RM progression (Epley)')}
                  />
                </div>
                <BentoLineChart
                  data={stats.sessions.map((s) => ({
                    label: s.dateLabel,
                    current: s.estimated1RM,
                  }))}
                  color="#ee5f56"
                  primaryLabel={t('1RM estimé', 'Estimated 1RM')}
                  yScale="tight"
                  formatTooltip={(v) => `${v} kg`}
                />
              </BentoBox>

              {def.bodyweightStandards && (
                <BentoBox span={2} className="space-y-2 p-4">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-amber-300" />
                    <p className="text-[15px] font-semibold text-white">
                      {t('Niveau de force', 'Strength level')}
                    </p>
                  </div>
                  <StrengthStandardGauge
                    estimated1RM={stats.best1RM}
                    bodyweightKg={bodyweightKg}
                    standards={def.bodyweightStandards}
                  />
                </BentoBox>
              )}

              <BentoBox span={2} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[15px] font-semibold text-white">
                      Rep Maxes (1RM – 12RM)
                    </p>
                    <p className="text-xs text-zinc-500">
                      {t('Meilleures charges par tranche', 'Best weights by rep range')}
                    </p>
                  </div>
                  <ChartPinButton
                    kind="exercise-rep-max"
                    exerciseId={def.id}
                    title={`${def.name} · Rep Maxes`}
                    subtitle={t('Records 1RM à 12RM', '1RM to 12RM records')}
                  />
                </div>
                <BentoRepMaxLadder entries={stats.repMaxLadder} />
              </BentoBox>

              <BentoBox span={2} className="space-y-3 p-4">
                <div>
                  <p className="text-[15px] font-semibold text-white">
                    {t('Charge max vs charge moyenne', 'Max weight vs average weight')}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {t('Série la plus lourde vs moyenne des séries', 'Heaviest set vs average of sets')}
                  </p>
                </div>
                <BentoLineChart
                  data={stats.sessions.map((s) => ({
                    label: s.dateLabel,
                    current: s.maxWeightKg,
                    secondary: s.avgWeightKg,
                  }))}
                  color="#38bdf8"
                  primaryLabel={t('Charge max', 'Max weight')}
                  secondaryLabel={t('Charge moyenne', 'Average weight')}
                  secondaryColor="#a78bfa"
                  secondaryDashed={false}
                  yScale="tight"
                  formatTooltip={(v) => `${v} kg`}
                />
              </BentoBox>

              <BentoBox span={2} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[15px] font-semibold text-white">
                      {t('Volume par séance', 'Volume per workout')}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {t('Cumul :', 'Total:')} {formatFrenchNumber(stats.totalLifetimeVolumeKg)} kg
                    </p>
                  </div>
                  <ChartPinButton
                    kind="exercise-volume"
                    exerciseId={def.id}
                    title={`${def.name} · Volume`}
                    subtitle={t('Volume soulevé par séance', 'Volume lifted per workout')}
                  />
                </div>

                <SegmentedControl
                  layoutId="exercise-detail-vol-mode"
                  value={volumeMode}
                  onChange={setVolumeMode}
                  options={[
                    { value: 'volumeKg', label: 'Volume (kg)' },
                    { value: 'totalSets', label: t('Séries', 'Sets') },
                    { value: 'totalReps', label: 'Reps' },
                  ]}
                />

                <BentoBarChart
                  data={stats.sessions.map((s) => ({
                    label: s.dateLabel,
                    val: s[volumeMode],
                  }))}
                  height={155}
                  series={[
                    {
                      key: 'val',
                      label:
                        volumeMode === 'volumeKg'
                          ? 'Volume'
                          : volumeMode === 'totalSets'
                            ? t('Séries', 'Sets')
                            : 'Reps',
                      color: '#fb923c',
                    },
                  ]}
                  formatAxis={(v) =>
                    v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`
                  }
                  formatTooltip={(v) =>
                    volumeMode === 'volumeKg'
                      ? `${formatFrenchNumber(v)} kg`
                      : `${v}`
                  }
                />
              </BentoBox>

              <BentoBox span={2} className="space-y-3 p-4">
                <div>
                  <p className="text-[15px] font-semibold text-white">
                    {t('Nuage Charge × Répétitions', 'Weight × Reps scatter')}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {t('Bleu : 28 derniers jours · Gris : historique', 'Blue: last 28 days · Gray: history')}
                  </p>
                </div>
                <BentoScatterChart points={stats.scatterPoints} />
              </BentoBox>
            </>
          )}
        </div>
      )}

      {/* ONGLET HISTORIQUE */}
      {activeTab === 'history' && (
        <div className="space-y-3">
          {history.length === 0 ? (
            <BentoBox span={2} className="p-6 text-center text-sm text-zinc-500">
              {t("Cet exercice n'apparaît dans aucune séance passée.", 'This exercise does not appear in any past workout.')}
            </BentoBox>
          ) : (
            history.map((h) => (
              <BentoBox
                key={h.workoutId}
                span={2}
                accentColor={getWorkoutColorHex(h.colorId)}
                className="space-y-2.5 py-3.5 pr-4 pl-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-semibold text-white">
                      {h.workoutTitle}
                    </p>
                    <p className="text-xs text-zinc-500">{h.dateLabel}</p>
                  </div>
                  <div className="text-right text-xs tabular-nums">
                    <p className="font-semibold text-white">
                      {formatFrenchNumber(h.volumeKg)} kg
                    </p>
                    <p className="text-zinc-500">1RM ~{h.best1RM} kg</p>
                  </div>
                </div>
                <div className="space-y-1 border-t border-white/[0.06] pt-2">
                  {h.sets.map((s, idx) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between text-xs tabular-nums"
                    >
                      <span className="text-zinc-500">{t('Série', 'Set')} {idx + 1}</span>
                      <span className="font-semibold text-zinc-200">
                        {s.weightKg} kg × {s.reps} reps
                      </span>
                      <span className="text-zinc-500">
                        ~{estimateOneRepMax(s.weightKg, s.reps)} kg 1RM
                      </span>
                    </div>
                  ))}
                </div>
              </BentoBox>
            ))
          )}
        </div>
      )}

      {/* ONGLET À PROPOS */}
      {activeTab === 'about' && (
        <div className="space-y-4">
          <BentoBox span={2} className="space-y-3 p-4">
            <p className="text-[15px] font-semibold text-white">
              {t('Muscles sollicités', 'Muscles worked')}
            </p>
            <div className="grid grid-cols-2 items-center gap-3 rounded-[20px] border border-white/[0.04] bg-[#1c1c20] px-3 py-4">
              <StrengthLogBodySvg
                side="front"
                getMuscleFill={getMuscleFill}
                selectedMuscle={null}
                onSelectMuscle={() => {}}
                className="mx-auto w-[90%]"
              />
              <StrengthLogBodySvg
                side="back"
                getMuscleFill={getMuscleFill}
                selectedMuscle={null}
                onSelectMuscle={() => {}}
                className="mx-auto w-[90%]"
              />
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <p className="text-zinc-500">
                  {t('Muscles principaux', 'Primary muscles')}
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {def.primaryMuscles.map((m) => (
                    <span
                      key={m}
                      className="rounded-full bg-[#df423a]/25 px-2.5 py-1 font-medium text-[#fca5a5]"
                    >
                      {getMuscleLabel(m, lang)}
                    </span>
                  ))}
                </div>
              </div>
              {def.secondaryMuscles.length > 0 && (
                <div>
                  <p className="text-zinc-500">
                    {t('Muscles secondaires', 'Secondary muscles')}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {def.secondaryMuscles.map((m) => (
                      <span
                        key={m}
                        className="rounded-full bg-white/[0.08] px-2.5 py-1 font-medium text-zinc-300"
                      >
                        {getMuscleLabel(m, lang)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </BentoBox>
        </div>
      )}
    </div>
  )
}
