import { useMemo, useState } from 'react'
import { chartColors, muscleHeat } from '@/theme/dataColors'
import { LineChart, Trophy } from 'lucide-react'
import { BentoBarChart } from '@/components/charts/BentoBarChart'
import { BentoLineChart } from '@/components/charts/BentoLineChart'
import {
  BentoRepMaxLadder,
  StrengthStandardGauge,
} from '@/components/charts/BentoRepMaxLadder'
import { BentoScatterChart } from '@/components/charts/BentoScatterChart'
import { ChartPinButton } from '@/components/charts/ChartPinButton'
import { WorkoutAvatar } from '@/components/workout/WorkoutAvatar'
import { BentoBox } from '@/components/ui/BentoBox'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import {
  EXERCISE_CATALOG,
  getExerciseById,
  getMuscleLabel,
} from '@/data/exerciseCatalog'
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
import { PageHeader } from '@/components/ui/PageHeader'
import { IconButton } from '@/components/ui/IconButton'
import { themeColor } from '@/theme/cssColor'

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
    if (def.primaryMuscles.includes(m)) return muscleHeat(4)
    if (def.secondaryMuscles.includes(m)) return muscleHeat(1)
    return themeColor('outline-variant')
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <PageHeader
        title={def.name}
        size="sm"
        onBack={onBack}
        actions={
          <ChartPinButton
            kind="exercise-1rm"
            exerciseId={def.id}
            title={`${def.name} · ${t('1RM estimé', 'Estimated 1RM')}`}
            subtitle={t('Progression du 1RM estimé (Epley)', 'Estimated 1RM progression (Epley)')}
          />
        }
      />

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
                'shrink-0 rounded-full px-4 py-1.5 text-body-small font-semibold transition-colors',
                active
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface',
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
            <IconButton
              icon={LineChart}
              label={t('Voir les courbes', 'View charts')}
              onClick={() => setActiveTab('stats')}
            />
          </div>

          {/* Pilules PR / Année */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setYearFilter('all')}
              className={cn(
                'rounded-full px-3 py-1 text-body-small font-semibold transition-colors',
                yearFilter === 'all'
                  ? 'bg-primary text-on-primary'
                  : 'border border-outline-variant/50 bg-surface-container text-on-surface-variant',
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
                  'rounded-full px-3 py-1 text-body-small font-semibold tabular-nums transition-colors',
                  yearFilter === yr
                    ? 'bg-primary text-on-primary'
                    : 'border border-outline-variant/50 bg-surface-container text-on-surface-variant',
                )}
              >
                {yr}
              </button>
            ))}
          </div>

          {recordRows.length === 0 ? (
            <BentoBox span={2} className="p-6 text-center text-body-medium text-outline">
              {t('Aucun record enregistré pour cette sélection.', 'No records for this selection.')}
            </BentoBox>
          ) : (
            <BentoBox span={2} className="m3-list p-0">
              {recordRows.map((row) => (
                <div
                  key={`${recordMode}-${row.primaryValue}`}
                  className="flex items-center justify-between px-4 py-3 text-body-medium tabular-nums"
                >
                  <div className="flex items-center gap-4">
                    <span className="min-w-[68px] font-semibold text-on-surface">
                      {recordMode === 'reps'
                        ? `${row.primaryValue} Rep${row.primaryValue > 1 ? 's' : ''}`
                        : `${row.primaryValue} kg`}
                    </span>
                    <span className="font-bold text-on-surface">
                      {recordMode === 'reps' ? (
                        <>
                          {row.secondaryValue}{' '}
                          <span className="text-body-small font-normal text-on-surface-variant">
                            kg
                          </span>
                        </>
                      ) : (
                        <>
                          {row.secondaryValue}{' '}
                          <span className="text-body-small font-normal text-on-surface-variant">
                            rep{row.secondaryValue > 1 ? 's' : ''}
                          </span>
                        </>
                      )}
                    </span>
                    {row.isCurrentPR && (
                      <span className="rounded bg-success/20 px-1.5 py-0.5 text-[10px] font-bold text-success">
                        PR
                      </span>
                    )}
                  </div>
                  <span className="text-body-small text-outline">{row.dateLabel}</span>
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
              <p className="text-label-small text-outline">{t('1RM Estimé', 'Estimated 1RM')}</p>
              <p className="mt-1 text-title-large font-bold text-on-surface tabular-nums">
                {stats.best1RM > 0 ? stats.best1RM : '—'}
                <span className="ml-0.5 text-body-small font-normal text-on-surface-variant">
                  kg
                </span>
              </p>
            </BentoBox>
            <BentoBox className="p-3.5">
              <p className="text-label-small text-outline">{t('Max soulevé', 'Heaviest lift')}</p>
              <p className="mt-1 text-title-large font-bold text-on-surface tabular-nums">
                {stats.bestWeightKg > 0 ? stats.bestWeightKg : '—'}
                <span className="ml-0.5 text-body-small font-normal text-on-surface-variant">
                  kg
                </span>
              </p>
            </BentoBox>
            <BentoBox className="p-3.5">
              <p className="text-label-small text-outline">{t('Séances', 'Workouts')}</p>
              <p className="mt-1 text-title-large font-bold text-on-surface tabular-nums">
                {stats.sessionsCount}
              </p>
            </BentoBox>
          </div>

          {stats.sessionsCount === 0 ? (
            <BentoBox span={2} className="p-6 text-center text-body-medium text-outline">
              {t('Aucune série enregistrée pour cet exercice.', 'No sets recorded for this exercise.')}
            </BentoBox>
          ) : (
            <>
              <BentoBox span={2} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-body-large font-semibold text-on-surface">
                      {t('1RM estimé (Epley)', 'Estimated 1RM (Epley)')}
                    </p>
                    <p className="text-body-small text-outline">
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
                  color={chartColors.primary}
                  primaryLabel={t('1RM estimé', 'Estimated 1RM')}
                  yScale="tight"
                  formatTooltip={(v) => `${v} kg`}
                />
              </BentoBox>

              {def.bodyweightStandards && (
                <BentoBox span={2} className="space-y-2 p-4">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-warning" />
                    <p className="text-body-large font-semibold text-on-surface">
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
                    <p className="text-body-large font-semibold text-on-surface">
                      Rep Maxes (1RM – 12RM)
                    </p>
                    <p className="text-body-small text-outline">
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
                  <p className="text-body-large font-semibold text-on-surface">
                    {t('Charge max vs charge moyenne', 'Max weight vs average weight')}
                  </p>
                  <p className="text-body-small text-outline">
                    {t('Série la plus lourde vs moyenne des séries', 'Heaviest set vs average of sets')}
                  </p>
                </div>
                <BentoLineChart
                  data={stats.sessions.map((s) => ({
                    label: s.dateLabel,
                    current: s.maxWeightKg,
                    secondary: s.avgWeightKg,
                  }))}
                  color={chartColors.secondary}
                  primaryLabel={t('Charge max', 'Max weight')}
                  secondaryLabel={t('Charge moyenne', 'Average weight')}
                  secondaryColor={chartColors.tertiary}
                  secondaryDashed={false}
                  yScale="tight"
                  formatTooltip={(v) => `${v} kg`}
                />
              </BentoBox>

              <BentoBox span={2} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-body-large font-semibold text-on-surface">
                      {t('Volume par séance', 'Volume per workout')}
                    </p>
                    <p className="text-body-small text-outline">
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
                      color: chartColors.primary,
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
                  <p className="text-body-large font-semibold text-on-surface">
                    {t('Nuage Charge × Répétitions', 'Weight × Reps scatter')}
                  </p>
                  <p className="text-body-small text-outline">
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
            <BentoBox span={2} className="p-6 text-center text-body-medium text-outline">
              {t("Cet exercice n'apparaît dans aucune séance passée.", 'This exercise does not appear in any past workout.')}
            </BentoBox>
          ) : (
            history.map((h) => (
              <BentoBox
                key={h.workoutId}
                span={2}
                className="space-y-3 rounded-[28px] p-4"
              >
                <div className="flex items-center gap-3">
                  <WorkoutAvatar shapeKey={h.workoutTitle} name={h.workoutTitle} colorId={h.colorId} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-title-medium-emphasized text-on-surface">
                      {h.workoutTitle}
                    </p>
                    <p className="text-body-small text-on-surface-variant">{h.dateLabel}</p>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="text-title-small-emphasized text-on-surface">
                      {formatFrenchNumber(h.volumeKg)} kg
                    </p>
                    <p className="text-body-small text-on-surface-variant">1RM ~{h.best1RM} kg</p>
                  </div>
                </div>
                <div className="space-y-1 rounded-[18px] bg-surface-container-high px-3 py-2">
                  {h.sets.map((s, idx) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between text-body-small tabular-nums"
                    >
                      <span className="text-outline">{t('Série', 'Set')} {idx + 1}</span>
                      <span className="font-semibold text-on-surface">
                        {s.weightKg} kg × {s.reps} reps
                      </span>
                      <span className="text-outline">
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
            <p className="text-body-large font-semibold text-on-surface">
              {t('Muscles sollicités', 'Muscles worked')}
            </p>
            <div className="grid grid-cols-2 items-center gap-3 rounded-[20px] border border-outline-variant/50 bg-surface-container-high px-3 py-4">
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

            <div className="space-y-2 text-body-small">
              <div>
                <p className="text-outline">
                  {t('Muscles principaux', 'Primary muscles')}
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {def.primaryMuscles.map((m) => (
                    <span
                      key={m}
                      className="rounded-full bg-error/25 px-2.5 py-1 font-medium text-error"
                    >
                      {getMuscleLabel(m, lang)}
                    </span>
                  ))}
                </div>
              </div>
              {def.secondaryMuscles.length > 0 && (
                <div>
                  <p className="text-outline">
                    {t('Muscles secondaires', 'Secondary muscles')}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {def.secondaryMuscles.map((m) => (
                      <span
                        key={m}
                        className="rounded-full bg-on-surface/[0.08] px-2.5 py-1 font-medium text-on-surface-variant"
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
