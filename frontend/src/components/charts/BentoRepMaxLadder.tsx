import { useI18n } from '@/lib/i18n'
import { chartColors } from '@/theme/dataColors'
import type { RepMaxEntry } from '@/lib/statsEngine'
import type { StrengthStandards } from '@/types/workout'

interface BentoRepMaxLadderProps {
  entries: RepMaxEntry[]
  accentColor?: string
}

export function BentoRepMaxLadder({
  entries,
  accentColor = chartColors.primary,
}: BentoRepMaxLadderProps) {
  const { t } = useI18n()
  const maxVal = Math.max(...entries.map((e) => e.bestWeightKg), 1)

  return (
    <div className="space-y-2.5">
      {entries.map((item) => {
        const pct = item.bestWeightKg > 0 ? (item.bestWeightKg / maxVal) * 100 : 0
        return (
          <div key={item.targetReps} className="space-y-1">
            <div className="flex items-center justify-between text-body-small">
              <div className="flex items-center gap-2">
                <span className="inline-flex min-w-[42px] justify-center rounded-md bg-on-surface/[0.06] px-1.5 py-0.5 text-label-small font-bold text-on-surface tabular-nums">
                  {item.targetReps}RM
                </span>
                {item.achievedDate ? (
                  <span className="text-label-small text-outline">
                    {t('Validé le', 'Achieved on')} {item.achievedDate}
                  </span>
                ) : (
                  <span className="text-label-small text-outline-variant">{t('Non tenté', 'Not attempted')}</span>
                )}
              </div>
              <span className="font-semibold text-on-surface tabular-nums">
                {item.bestWeightKg > 0 ? `${item.bestWeightKg} kg` : '—'}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-on-surface/[0.06]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${pct}%`,
                  backgroundColor: accentColor,
                }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

interface StrengthStandardGaugeProps {
  estimated1RM: number
  bodyweightKg: number
  standards: StrengthStandards
}

export function StrengthStandardGauge({
  estimated1RM,
  bodyweightKg,
  standards,
}: StrengthStandardGaugeProps) {
  const { t } = useI18n()
  const ratio = bodyweightKg > 0 ? estimated1RM / bodyweightKg : 0
  const maxRatio = standards.elite * 1.1
  const markerPct = Math.min(100, Math.max(0, (ratio / maxRatio) * 100))

  const levelLabel =
    ratio >= standards.elite
      ? t('Élite', 'Elite')
      : ratio >= standards.advanced
        ? t('Avancé', 'Advanced')
        : ratio >= standards.intermediate
          ? t('Intermédiaire', 'Intermediate')
          : ratio >= standards.beginner
            ? t('Novice', 'Novice')
            : t('Débutant', 'Beginner')

  const tiers = [
    { label: t('Déb.', 'Beg.'), val: standards.beginner },
    { label: t('Inter.', 'Int.'), val: standards.intermediate },
    { label: t('Avancé', 'Adv.'), val: standards.advanced },
    { label: t('Élite', 'Elite'), val: standards.elite },
  ]

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-body-small text-on-surface-variant">
            {t('Niveau estimé', 'Estimated level')} ({bodyweightKg} {t('kg PDC', 'kg BW')})
          </p>
          <p className="text-body-large font-bold text-on-surface">
            {levelLabel}{' '}
            <span className="text-body-small font-medium text-on-surface-variant tabular-nums">
              ({ratio.toFixed(2)}× {t('PDC', 'BW')})
            </span>
          </p>
        </div>
        <span className="rounded-full bg-success/15 px-2.5 py-1 text-body-small font-semibold text-success tabular-nums">
          1RM {estimated1RM} kg
        </span>
      </div>

      {/* Barre SVG graduée */}
      <div className="relative pt-2 pb-1">
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-gradient-to-r from-outline-variant via-sky-400 via-60% to-success" />
        <div
          className="absolute top-0.5 h-5 w-1 -translate-x-1/2 rounded-full bg-primary"
          style={{ left: `${markerPct}%` }}
        />
      </div>

      <div className="grid grid-cols-4 gap-1 text-center text-[10px] text-outline tabular-nums">
        {tiers.map((t) => (
          <div key={t.label}>
            <p className="font-medium text-on-surface-variant">{t.label}</p>
            <p>{Math.round(t.val * bodyweightKg)} kg</p>
          </div>
        ))}
      </div>
    </div>
  )
}
