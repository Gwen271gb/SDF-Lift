import { useMemo, useState } from 'react'
import { Dumbbell, HelpCircle, X } from 'lucide-react'
import { ChartPinButton } from '@/components/charts/ChartPinButton'
import { BentoBox } from '@/components/ui/BentoBox'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { getMuscleLabel } from '@/data/exerciseCatalog'
import {
  StrengthLogBodySvg,
  type BodyMuscleId,
} from '@/features/stats/StrengthLogBodySvg'
import {
  computeMuscleBalance,
  computeMuscleBreakdown,
  filterLogsByPeriod,
} from '@/lib/statsEngine'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'

export type MuscleScope = 'day' | 'week'

const INTENSITY_LEVELS = [
  {
    level: 0,
    label: 'Repos',
    labelEn: 'Rest',
    color: '#9ca2ae',
    dayRange: '0 exo',
    weekRange: '0 exo',
    dayRangeEn: '0 ex.',
    weekRangeEn: '0 ex.',
  },
  {
    level: 1,
    label: 'Léger',
    labelEn: 'Light',
    color: '#f2b8b5',
    dayRange: '1 exo',
    weekRange: '1–2 exos',
    dayRangeEn: '1 ex.',
    weekRangeEn: '1–2 ex.',
  },
  {
    level: 2,
    label: 'Modéré',
    labelEn: 'Moderate',
    color: '#f18c86',
    dayRange: '2 exos',
    weekRange: '3–4 exos',
    dayRangeEn: '2 ex.',
    weekRangeEn: '3–4 ex.',
  },
  {
    level: 3,
    label: 'Soutenu',
    labelEn: 'High',
    color: '#ee5f56',
    dayRange: '3 exos',
    weekRange: '5–6 exos',
    dayRangeEn: '3 ex.',
    weekRangeEn: '5–6 ex.',
  },
  {
    level: 4,
    label: 'Intense',
    labelEn: 'Intense',
    color: '#df423a',
    dayRange: '4+ exos',
    weekRange: '7+ exos',
    dayRangeEn: '4+ ex.',
    weekRangeEn: '7+ ex.',
  },
] as const

function getIntensityLevel(
  exerciseCount: number,
  scope: MuscleScope,
): 0 | 1 | 2 | 3 | 4 {
  if (exerciseCount <= 0) return 0
  if (scope === 'day') {
    if (exerciseCount === 1) return 1
    if (exerciseCount === 2) return 2
    if (exerciseCount === 3) return 3
    return 4
  }
  if (exerciseCount <= 2) return 1
  if (exerciseCount <= 4) return 2
  if (exerciseCount <= 6) return 3
  return 4
}

interface MuscleHeatmapCardProps {
  initialScope?: MuscleScope
  showPin?: boolean
}

export function MuscleHeatmapCard({
  initialScope = 'day',
  showPin = false,
}: MuscleHeatmapCardProps) {
  const { logs, settings, referenceNow } = useAppData()
  const { t, lang, isEn } = useI18n()
  const [scope, setScope] = useState<MuscleScope>(initialScope)
  const [selectedMuscle, setSelectedMuscle] = useState<BodyMuscleId | null>(null)
  const [showHelp, setShowHelp] = useState(false)

  const scopedLogs = useMemo(() => {
    if (scope === 'week') {
      return filterLogsByPeriod(logs, '7d', referenceNow).current
    }
    // « Aujourd'hui » : prend la séance du jour courant ou la plus récente des dernières 24h
    const sorted = [...logs].sort(
      (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
    )
    const todayPrefix = referenceNow.toISOString().slice(0, 10)
    const todayLogs = sorted.filter((l) => l.startedAt.startsWith(todayPrefix))
    if (todayLogs.length > 0) return todayLogs
    return sorted.slice(0, 1)
  }, [logs, scope, referenceNow])

  const breakdown = useMemo(
    () => computeMuscleBreakdown(scopedLogs),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scopedLogs, settings.secondaryMuscleWeight, lang],
  )

  const balance = useMemo(
    () => computeMuscleBalance(scopedLogs),
    [scopedLogs],
  )

  const muscleMap = useMemo(() => {
    return new Map(breakdown.map((item) => [item.muscle, item]))
  }, [breakdown])

  const uniqueExercisesCount = useMemo(() => {
    const ids = new Set<string>()
    for (const w of scopedLogs) {
      for (const e of w.entries) ids.add(e.exerciseId)
    }
    return ids.size
  }, [scopedLogs])

  const getMuscleFill = (muscle: BodyMuscleId) => {
    const count = muscleMap.get(muscle)?.exerciseCount ?? 0
    const level = getIntensityLevel(count, scope)
    return INTENSITY_LEVELS[level].color
  }

  const topMuscles = breakdown.slice(0, 5)

  const handleToggleMuscle = (muscle: BodyMuscleId) => {
    setSelectedMuscle((prev) => (prev === muscle ? null : muscle))
  }

  const selectedEntry = selectedMuscle ? muscleMap.get(selectedMuscle) : null
  const selectedLevel = selectedMuscle
    ? getIntensityLevel(selectedEntry?.exerciseCount ?? 0, scope)
    : 0
  const selectedMeta = INTENSITY_LEVELS[selectedLevel]

  return (
    <BentoBox span={2} className="space-y-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[16px] font-semibold tracking-tight text-white">
            {t('Muscles travaillés', 'Muscles worked')}
          </p>
          <p className="mt-0.5 text-xs text-zinc-400 tabular-nums">
            {uniqueExercisesCount}{' '}
            {t(
              `exercice${uniqueExercisesCount > 1 ? 's' : ''}`,
              `exercise${uniqueExercisesCount !== 1 ? 's' : ''}`,
            )}{' '}
            · {muscleMap.size}{' '}
            {t('groupes sollicités', 'muscle groups')}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {showPin && (
            <ChartPinButton
              kind="muscle-heatmap"
              title={t('Muscles travaillés (Heatmap)', 'Muscles worked (Heatmap)')}
              subtitle={t('Schéma anatomique interactif', 'Interactive anatomical diagram')}
            />
          )}
          <button
            type="button"
            onClick={() => setShowHelp((v) => !v)}
            aria-label={t('Comprendre les couleurs', 'Understand the colors')}
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors',
              showHelp
                ? 'border-white/30 bg-white/15 text-white'
                : 'border-white/[0.08] bg-black/40 text-zinc-400 hover:text-white',
            )}
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>
      </div>

      <SegmentedControl
        layoutId="muscle-scope-pill"
        value={scope}
        onChange={(next) => {
          setScope(next)
          setSelectedMuscle(null)
        }}
        options={[
          { value: 'day', label: t('Dernière séance', 'Last workout') },
          { value: 'week', label: t('7 derniers jours', 'Last 7 days') },
        ]}
      />

      {showHelp && (
        <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-black/60 p-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white">
              {t('Lecture de la carte', 'Reading the map')} (
              {scope === 'day' ? t('séance', 'workout') : t('7 jours', '7 days')})
            </span>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              aria-label={t("Fermer l'aide", 'Close help')}
              className="text-zinc-500 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-400">
            {isEn ? (
              <>
                The color reflects the{' '}
                <strong className="text-zinc-200">number of exercises done</strong>{' '}
                working each muscle group. Tap a muscle to see the details and
                the sets performed.
              </>
            ) : (
              <>
                La couleur reflète le{' '}
                <strong className="text-zinc-200">
                  nombre d&apos;exercices réalisés
                </strong>{' '}
                sollicitant chaque groupe musculaire. Appuie sur un muscle pour voir
                le détail et les séries effectuées.
              </>
            )}
          </p>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-0.5">
            {INTENSITY_LEVELS.map((tier) => (
              <div key={tier.level} className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: tier.color }}
                />
                <span className="font-medium text-white">{isEn ? tier.labelEn : tier.label}</span>
                <span className="text-[11px] text-zinc-500 tabular-nums">
                  (
                  {scope === 'day'
                    ? isEn
                      ? tier.dayRangeEn
                      : tier.dayRange
                    : isEn
                      ? tier.weekRangeEn
                      : tier.weekRange}
                  )
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 items-center gap-3 px-1 py-2">
        <StrengthLogBodySvg
          side="front"
          getMuscleFill={getMuscleFill}
          selectedMuscle={selectedMuscle}
          onSelectMuscle={handleToggleMuscle}
          className="mx-auto w-[95%]"
        />
        <StrengthLogBodySvg
          side="back"
          getMuscleFill={getMuscleFill}
          selectedMuscle={selectedMuscle}
          onSelectMuscle={handleToggleMuscle}
          className="mx-auto w-[95%]"
        />
      </div>

      <div className="flex items-center justify-between px-1 text-[11px] text-zinc-500">
        <div className="flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: INTENSITY_LEVELS[0].color }}
          />
          <span>{t('Repos', 'Rest')}</span>
        </div>

        <div className="flex items-center gap-2">
          <span>{t('Faible', 'Low')}</span>
          <div className="flex items-center gap-1">
            {INTENSITY_LEVELS.slice(1).map((tier) => (
              <span
                key={tier.level}
                className="h-2 w-4 rounded-full"
                style={{ backgroundColor: tier.color }}
              />
            ))}
          </div>
          <span>{t('Intense', 'Intense')}</span>
        </div>
      </div>

      {selectedMuscle && (
        <div className="space-y-2.5 rounded-2xl border border-white/10 bg-black/55 p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white/15"
                style={{ backgroundColor: selectedMeta.color }}
              />
              <div>
                <p className="text-[14px] font-semibold text-white">
                  {getMuscleLabel(selectedMuscle, lang)}
                </p>
                <p className="text-[11px] text-zinc-400 tabular-nums">
                  {isEn ? selectedMeta.labelEn : selectedMeta.label} ·{' '}
                  {selectedEntry?.exerciseCount ?? 0}{' '}
                  {isEn
                    ? `exercise${(selectedEntry?.exerciseCount ?? 0) !== 1 ? 's' : ''}`
                    : `exercice${(selectedEntry?.exerciseCount ?? 0) > 1 ? 's' : ''}`}
                  {selectedEntry
                    ? isEn
                      ? ` · ${selectedEntry.primarySets} prim. sets / ${selectedEntry.secondarySets} sec.`
                      : ` · ${selectedEntry.primarySets} s. princ. / ${selectedEntry.secondarySets} sec.`
                    : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedMuscle(null)}
              aria-label={t('Fermer le détail', 'Close details')}
              className="rounded-full p-1 text-zinc-500 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {selectedEntry && selectedEntry.exercises.length > 0 ? (
            <ul className="space-y-1.5 border-t border-white/[0.06] pt-2">
              {selectedEntry.exercises.map((ex) => (
                <li
                  key={`${selectedMuscle}-${ex.exerciseId}`}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="flex min-w-0 items-center gap-2 text-zinc-200">
                    <Dumbbell className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                    <span className="truncate">{ex.name}</span>
                  </span>
                  <span
                    className={cn(
                      'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium tabular-nums',
                      ex.role === 'primary'
                        ? 'bg-[#ee5f56]/20 text-[#f2b8b5]'
                        : 'bg-white/[0.06] text-zinc-400',
                    )}
                  >
                    {ex.role === 'primary' ? t('Princ.', 'Prim.') : 'Sec.'} · {ex.sets} {t('s.', 'sets')}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-zinc-500">
              {t('Aucun exercice réalisé pour ce muscle sur la période.', 'No exercises done for this muscle in this period.')}
            </p>
          )}
        </div>
      )}

      <div className="space-y-2 border-t border-white/[0.06] pt-3">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-medium text-zinc-400">{t('Répartition', 'Split')}</span>
          <div className="flex items-center gap-3 text-zinc-400 tabular-nums">
            <span>
              {t('Haut', 'Upper')} <strong className="text-white">{balance.upperPct}%</strong>
            </span>
            <span>
              {t('Bas', 'Lower')} <strong className="text-white">{balance.lowerPct}%</strong>
            </span>
            <span>
              {t('Tronc', 'Core')} <strong className="text-white">{balance.corePct}%</strong>
            </span>
          </div>
        </div>
        <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
          {balance.upperPct > 0 && (
            <div
              className="h-full bg-[#df423a] transition-all duration-300"
              style={{ width: `${balance.upperPct}%` }}
            />
          )}
          {balance.lowerPct > 0 && (
            <div
              className="h-full bg-[#ee5f56] transition-all duration-300"
              style={{ width: `${balance.lowerPct}%` }}
            />
          )}
          {balance.corePct > 0 && (
            <div
              className="h-full bg-[#f2b8b5] transition-all duration-300"
              style={{ width: `${balance.corePct}%` }}
            />
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {topMuscles.map((entry) => {
          const level = getIntensityLevel(entry.exerciseCount, scope)
          const tierColor = INTENSITY_LEVELS[level].color
          const isSelected = selectedMuscle === entry.muscle
          return (
            <button
              key={entry.muscle}
              type="button"
              onClick={() => handleToggleMuscle(entry.muscle)}
              className={cn(
                'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                isSelected
                  ? 'border-white/40 bg-white/15 text-white'
                  : 'border-white/[0.07] bg-black/40 text-zinc-300 hover:border-white/20',
              )}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: tierColor }}
              />
              <span>{entry.label}</span>
              <span className="text-zinc-500 tabular-nums">
                {entry.exerciseCount}
              </span>
            </button>
          )
        })}
      </div>
    </BentoBox>
  )
}
