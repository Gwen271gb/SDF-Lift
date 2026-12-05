import { useMemo, useState, type ElementType } from 'react'
import {
  Award,
  BarChart3,
  ChevronRight,
  Disc,
  Dumbbell,
  Flame,
  HelpCircle,
  TrendingUp,
} from 'lucide-react'
import { PlateCalculatorPanel } from '@/components/tools/PlateCalculatorDrawer'
import { BentoBox } from '@/components/ui/BentoBox'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { estimateOneRepMax } from '@/lib/statsEngine'
import { useI18n } from '@/lib/i18n'
import { cn, formatFrenchNumber } from '@/lib/utils'
import {
  computeDailyNutrition,
  computeMaxAttemptWarmup,
  computeMeetAttempts,
  computeRpeEstimation,
  computeStrengthScores,
  computeWarmupRamp,
} from '@/lib/workoutTools'
import { useAppData } from '@/store/AppDataContext'
import { PageHeader } from '@/components/ui/PageHeader'
import { Chip } from '@/components/ui/Chip'
import { SectionTitle } from '@/components/ui/SectionTitle'

interface CalculatorsViewProps {
  onBack: () => void
}

type CalcPage =
  | 'hub'
  | '1rm'
  | 'plates'
  | 'rpe'
  | 'warmup-max'
  | 'strength-scores'
  | 'nutrition'

const PCT_TABLE = [100, 95, 90, 85, 80, 75, 70, 65, 60]
const RPE_VALUES = [10, 9.5, 9, 8.5, 8, 7.5, 7, 6.5, 6]

interface CalcMenuItem {
  id: Exclude<CalcPage, 'hub'>
  label: string
  labelEn: string
  subtitle: string
  subtitleEn: string
  helpText: string
  helpTextEn: string
  icon: ElementType
  iconColor: string
}

const HUB_GROUPS: Array<{ title: string; titleEn: string; items: CalcMenuItem[] }> = [
  {
    title: 'Charge & Intensité',
    titleEn: 'Load & Intensity',
    items: [
      {
        id: '1rm',
        label: 'Calculateur 1RM & %',
        labelEn: '1RM & % Calculator',
        subtitle: 'Estimation max et table de pourcentages',
        subtitleEn: 'Max estimate and percentage table',
        helpText:
          'Estime ton 1RM à partir de n’importe quelle série (Epley ou Brzycki selon tes paramètres) et affiche les charges cibles de 60% à 100%.',
        helpTextEn:
          'Estimates your 1RM from any set (Epley or Brzycki depending on your settings) and shows target weights from 60% to 100%.',
        icon: Dumbbell,
        iconColor: 'text-warning',
      },
      {
        id: 'plates',
        label: 'Calculateur de disques',
        labelEn: 'Plate Calculator',
        subtitle: 'Répartition exacte par côté de barre',
        subtitleEn: 'Exact plate split per side of the bar',
        helpText:
          'Calcule la combinaison de disques à charger de chaque côté selon ta barre et tes disques disponibles en salle.',
        helpTextEn:
          'Calculates the plate combination to load on each side based on your bar and the plates available at your gym.',
        icon: Disc,
        iconColor: 'text-sky-400',
      },
      {
        id: 'rpe',
        label: 'Calculateur RPE / RIR',
        labelEn: 'RPE / RIR Calculator',
        subtitle: 'Équivalence répétitions en réserve & cibles',
        subtitleEn: 'Reps in reserve equivalence & targets',
        helpText:
          'À partir d’une série notée en RPE (6–10) ou RIR (4–0), déduit ton 1RM du jour et génère la grille de charges pour tes prochaines séries.',
        helpTextEn:
          'From a set rated in RPE (6–10) or RIR (4–0), estimates your 1RM for the day and builds the weight grid for your next sets.',
        icon: BarChart3,
        iconColor: 'text-error',
      },
    ],
  },
  {
    title: 'Max, Records & Scores',
    titleEn: 'Max, Records & Scores',
    items: [
      {
        id: 'warmup-max',
        label: 'Échauffement & Montée au Max',
        labelEn: 'Warm-up & Max Attempt',
        subtitle: 'Série de travail, tentative PR & 3 barres',
        subtitleEn: 'Working set, PR attempt & 3 attempts',
        helpText:
          'Prépare ta montée en charge progressive sans fatigue excessive, que ce soit avant tes séries de travail ou pour tenter un vrai PR à 100%.',
        helpTextEn:
          'Plan a progressive ramp-up without excess fatigue, whether before your working sets or to go for a true 100% PR.',
        icon: TrendingUp,
        iconColor: 'text-error',
      },
      {
        id: 'strength-scores',
        label: 'Score Force (DOTS & IPF GL)',
        labelEn: 'Strength Score (DOTS & IPF GL)',
        subtitle: 'Comparaison relative au poids de corps',
        subtitleEn: 'Bodyweight-relative comparison',
        helpText:
          'Calcule ton score DOTS et tes points IPF Goodlift (formules officielles Powerlifting Raw) pour comparer tes performances quel que soit le poids de corps.',
        helpTextEn:
          'Calculates your DOTS score and IPF Goodlift points (official Raw powerlifting formulas) to compare your performance regardless of bodyweight.',
        icon: Award,
        iconColor: 'text-violet-400',
      },
    ],
  },
  {
    title: 'Nutrition & Récupération',
    titleEn: 'Nutrition & Recovery',
    items: [
      {
        id: 'nutrition',
        label: 'Calories (TDEE) & Protéines',
        labelEn: 'Calories (TDEE) & Protein',
        subtitle: 'Maintien, sèche, prise de masse & g/kg',
        subtitleEn: 'Maintenance, cut, bulk & g/kg',
        helpText:
          'Estime ta dépense calorique journalière (Mifflin-St Jeor) et ta fourchette recommandée de protéines (1,6 à 2,2 g/kg).',
        helpTextEn:
          'Estimates your daily calorie expenditure (Mifflin-St Jeor) and your recommended protein range (1.6 to 2.2 g/kg).',
        icon: Flame,
        iconColor: 'text-success',
      },
    ],
  },
]

export function CalculatorsView({ onBack }: CalculatorsViewProps) {
  const { settings, bodyweightKg } = useAppData()
  const { t, isEn } = useI18n()
  const [page, setPage] = useState<CalcPage>('hub')
  const [openHelpId, setOpenHelpId] = useState<string | null>(null)

  // 1RM Calc
  const [calcWeight, setCalcWeight] = useState(100)
  const [calcReps, setCalcReps] = useState(6)

  // RPE / RIR Calc
  const [rpeWeight, setRpeWeight] = useState(100)
  const [rpeReps, setRpeReps] = useState(5)
  const [rpeVal, setRpeVal] = useState(8)

  // Warmup / Max Attempt
  const [warmupMode, setWarmupMode] = useState<'max' | 'working'>('max')
  const [warmupTarget, setWarmupTarget] = useState(120)

  // DOTS / IPF GL
  const [scoreSex, setScoreSex] = useState<'male' | 'female'>('male')
  const [scoreBw, setScoreBw] = useState(bodyweightKg || 78)
  const [scoreTotal, setScoreTotal] = useState(480)

  // Nutrition TDEE & Protéines
  const [nutriSex, setNutriSex] = useState<'male' | 'female'>('male')
  const [nutriWeight, setNutriWeight] = useState(bodyweightKg || 78)
  const [nutriHeight, setNutriHeight] = useState(178)
  const [nutriAge, setNutriAge] = useState(24)
  const [activityFactor, setActivityFactor] = useState(1.55)

  const est1RM = useMemo(
    () => estimateOneRepMax(calcWeight, calcReps, settings.oneRmFormula),
    [calcWeight, calcReps, settings.oneRmFormula],
  )

  const rpeResult = useMemo(
    () =>
      computeRpeEstimation(
        rpeWeight,
        rpeReps,
        rpeVal,
        settings.weightRoundStepKg,
      ),
    [rpeWeight, rpeReps, rpeVal, settings.weightRoundStepKg],
  )

  const warmupSteps = useMemo(
    () =>
      warmupMode === 'max'
        ? computeMaxAttemptWarmup(
            warmupTarget,
            settings.defaultBarWeightKg,
            settings.weightRoundStepKg,
          )
        : computeWarmupRamp(
            warmupTarget,
            settings.defaultBarWeightKg,
            settings.weightRoundStepKg,
            settings.warmupRampSteps,
          ),
    [
      warmupMode,
      warmupTarget,
      settings.defaultBarWeightKg,
      settings.weightRoundStepKg,
      settings.warmupRampSteps,
    ],
  )

  const meetAttempts = useMemo(
    () => computeMeetAttempts(warmupTarget, settings.weightRoundStepKg),
    [warmupTarget, settings.weightRoundStepKg],
  )

  const scores = useMemo(
    () => computeStrengthScores(scoreTotal, scoreBw, scoreSex),
    [scoreTotal, scoreBw, scoreSex],
  )

  const nutrition = useMemo(
    () =>
      computeDailyNutrition({
        weightKg: nutriWeight,
        heightCm: nutriHeight,
        ageYears: nutriAge,
        sex: nutriSex,
        activityFactor,
      }),
    [nutriWeight, nutriHeight, nutriAge, nutriSex, activityFactor],
  )

  const currentMeta = HUB_GROUPS.flatMap((g) => g.items).find(
    (item) => item.id === page,
  )

  return (
    <div className="space-y-4 pb-4">
      <PageHeader
        title={
          currentMeta
            ? isEn
              ? currentMeta.labelEn
              : currentMeta.label
            : t('Calculateurs', 'Calculators')
        }
        subtitle={currentMeta && (isEn ? currentMeta.subtitleEn : currentMeta.subtitle)}
        onBack={() => (page === 'hub' ? onBack() : setPage('hub'))}
      />

      {/* Hub épuré façon StrengthLog (04-calculateurs-hub.png) */}
      {page === 'hub' && (
        <div className="space-y-4">
          {HUB_GROUPS.map((group) => (
            <section key={group.title} className="space-y-2">
              <SectionTitle>
                {isEn ? group.titleEn : group.title}
              </SectionTitle>
              <BentoBox span={2} className="m3-list p-0">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const helpOpen = openHelpId === item.id
                  return (
                    <div key={item.id}>
                      <div className="flex min-h-16 items-center justify-between gap-2 px-4 py-2">
                        <button
                          type="button"
                          onClick={() => setPage(item.id)}
                          className="flex min-w-0 flex-1 items-center gap-4 text-left"
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
                            <Icon className="h-5 w-5" />
                          </span>
                          <span className="truncate text-body-large text-on-surface">
                            {isEn ? item.labelEn : item.label}
                          </span>
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenHelpId((cur) =>
                                cur === item.id ? null : item.id,
                              )
                            }
                            aria-label={t(`Aide ${item.label}`, `Help ${item.labelEn}`)}
                            className={cn(
                              'flex h-8 w-8 items-center justify-center rounded-full transition-colors',
                              helpOpen
                                ? 'bg-on-surface/10 text-on-surface'
                                : 'text-outline hover:text-on-surface-variant',
                            )}
                          >
                            <HelpCircle className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPage(item.id)}
                            aria-label={t(`Ouvrir ${item.label}`, `Open ${item.labelEn}`)}
                            className="flex h-7 w-6 items-center justify-center text-outline-variant"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {helpOpen && (
                        <p className="border-t border-outline-variant/50 bg-surface-container-lowest/35 px-4 py-2.5 text-body-small text-on-surface-variant">
                          {isEn ? item.helpTextEn : item.helpText}
                        </p>
                      )}
                    </div>
                  )
                })}
              </BentoBox>
            </section>
          ))}
        </div>
      )}

      {page === 'plates' && <PlateCalculatorPanel initialWeightKg={100} />}

      {page === '1rm' && (
        <div className="space-y-4">
          <BentoBox span={2} className="space-y-4 p-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="rounded-2xl bg-surface-container-lowest/45 p-3">
                <span className="text-label-small text-outline">{t('Charge (kg)', 'Weight (kg)')}</span>
                <input
                  type="number"
                  step="0.5"
                  inputMode="decimal"
                  value={calcWeight}
                  onChange={(e) =>
                    setCalcWeight(Math.max(0, parseFloat(e.target.value) || 0))
                  }
                  className="mt-1 w-full bg-transparent text-headline-small font-bold text-on-surface tabular-nums outline-none"
                />
              </label>
              <label className="rounded-2xl bg-surface-container-lowest/45 p-3">
                <span className="text-label-small text-outline">{t('Répétitions', 'Reps')}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={calcReps}
                  onChange={(e) =>
                    setCalcReps(Math.max(1, parseInt(e.target.value, 10) || 1))
                  }
                  className="mt-1 w-full bg-transparent text-headline-small font-bold text-on-surface tabular-nums outline-none"
                />
              </label>
            </div>

            <div className="rounded-2xl border border-outline-variant/50 bg-on-surface/[0.04] p-4 text-center">
              <p className="text-body-small text-on-surface-variant">
                {t('1RM estimé', 'Estimated 1RM')} (
                {settings.oneRmFormula === 'brzycki' ? 'Brzycki' : 'Epley'})
              </p>
              <p className="mt-1 text-headline-large font-bold text-on-surface tabular-nums">
                {est1RM} kg
              </p>
            </div>
          </BentoBox>

          <BentoBox span={2} className="m3-list p-0">
            {PCT_TABLE.map((pct) => (
              <div
                key={pct}
                className="flex items-center justify-between px-4 py-2.5 text-body-small tabular-nums"
              >
                <span className="font-semibold text-on-surface-variant">{pct}%</span>
                <span className="text-body-medium font-bold text-on-surface">
                  {Math.round(((est1RM * pct) / 100) * 2) / 2} kg
                </span>
              </div>
            ))}
          </BentoBox>
        </div>
      )}

      {page === 'rpe' && (
        <div className="space-y-4">
          <BentoBox span={2} className="space-y-4 p-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="rounded-2xl bg-surface-container-lowest/45 p-3">
                <span className="text-label-small text-outline">{t('Charge (kg)', 'Weight (kg)')}</span>
                <input
                  type="number"
                  step="2.5"
                  inputMode="decimal"
                  value={rpeWeight}
                  onChange={(e) =>
                    setRpeWeight(Math.max(0, parseFloat(e.target.value) || 0))
                  }
                  className="mt-1 w-full bg-transparent text-headline-small font-bold text-on-surface tabular-nums outline-none"
                />
              </label>
              <label className="rounded-2xl bg-surface-container-lowest/45 p-3">
                <span className="text-label-small text-outline">{t('Répétitions', 'Reps')}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={rpeReps}
                  onChange={(e) =>
                    setRpeReps(
                      Math.min(12, Math.max(1, parseInt(e.target.value, 10) || 1)),
                    )
                  }
                  className="mt-1 w-full bg-transparent text-headline-small font-bold text-on-surface tabular-nums outline-none"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-body-small text-on-surface-variant">
                <span>{t('RPE ressenti', 'Perceived RPE')}</span>
                <span className="font-semibold text-sky-300 tabular-nums">
                  RIR {Math.max(0, 10 - rpeVal)}
                </span>
              </div>
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                {RPE_VALUES.map((val) => {
                  const active = rpeVal === val
                  return (
                    <Chip
                      selected={active}
                      className="font-semibold tabular-nums"
                      key={val}
                      onClick={() => setRpeVal(val)}
                    >
                      {val}
                    </Chip>
                  )
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-outline-variant/50 bg-on-surface/[0.04] p-4 text-center">
              <p className="text-body-small text-on-surface-variant">
                {t('1RM estimé', 'Estimated 1RM')} ({rpeResult.pctUsed}% {t('utilisés', 'used')})
              </p>
              <p className="mt-1 text-headline-large font-bold text-on-surface tabular-nums">
                {rpeResult.estimated1RM} kg
              </p>
            </div>
          </BentoBox>

          <BentoBox span={2} className="space-y-2 p-4">
            <p className="text-body-small font-semibold text-on-surface-variant">
              {t(
                `Charges cibles par Reps × RPE / RIR (arrondi ${settings.weightRoundStepKg} kg)`,
                `Target weights by Reps × RPE / RIR (rounded to ${settings.weightRoundStepKg} kg)`,
              )}
            </p>
            <div className="grid grid-cols-5 gap-1 border-b border-outline-variant/50 pb-1.5 text-center text-[10px] font-semibold text-outline">
              <span className="text-left">Reps</span>
              <span>RPE 10</span>
              <span>RPE 9</span>
              <span>RPE 8</span>
              <span>RPE 7</span>
            </div>
            <div className="divide-y divide-outline-variant/50 text-center text-body-small tabular-nums">
              {rpeResult.matrix.map((row) => (
                <div
                  key={row.reps}
                  className="grid grid-cols-5 items-center py-2"
                >
                  <span className="text-left font-bold text-on-surface-variant">
                    {row.reps}
                  </span>
                  <span className="font-semibold text-error">
                    {row.rpe10Kg}
                  </span>
                  <span className="text-on-surface">{row.rpe9Kg}</span>
                  <span className="text-on-surface">{row.rpe8Kg}</span>
                  <span className="text-on-surface-variant">{row.rpe7Kg}</span>
                </div>
              ))}
            </div>
          </BentoBox>
        </div>
      )}

      {page === 'warmup-max' && (
        <div className="space-y-4">
          <SegmentedControl
            layoutId="warmup-max-mode"
            value={warmupMode}
            onChange={setWarmupMode}
            options={[
              { value: 'max', label: t('Tentative Max (1RM)', 'Max attempt (1RM)') },
              { value: 'working', label: t('Série de travail', 'Working set') },
            ]}
          />

          <BentoBox span={2} className="p-4">
            <label className="block">
              <span className="text-body-small text-on-surface-variant">
                {warmupMode === 'max'
                  ? t('Barre maximale visée (kg)', 'Target max weight (kg)')
                  : t('Charge de travail visée (kg)', 'Target working weight (kg)')}
              </span>
              <input
                type="number"
                step="2.5"
                inputMode="decimal"
                value={warmupTarget}
                onChange={(e) =>
                  setWarmupTarget(Math.max(0, parseFloat(e.target.value) || 0))
                }
                className="mt-1 w-full bg-transparent text-headline-large font-bold text-on-surface tabular-nums outline-none"
              />
            </label>
          </BentoBox>

          <BentoBox span={2} className="m3-list p-0">
            {warmupSteps.map((step) => (
              <div
                key={step.stepNumber}
                className="flex items-center justify-between px-4 py-3 text-body-small tabular-nums"
              >
                <span className="font-semibold text-on-surface-variant">
                  {t('Échauffement', 'Warm-up')} {step.stepNumber} ({step.percent}%)
                </span>
                <span className="text-body-medium font-bold text-on-surface">
                  {step.weightKg} kg × {step.reps} reps
                </span>
              </div>
            ))}
            {warmupMode === 'max' && (
              <div className="flex items-center justify-between bg-success/10 px-4 py-3 text-body-small tabular-nums">
                <span className="font-semibold text-success">
                  {t('Tentative PR (100%)', 'PR attempt (100%)')}
                </span>
                <span className="text-body-medium font-bold text-on-surface">
                  {warmupTarget} kg × 1 rep
                </span>
              </div>
            )}
          </BentoBox>

          {warmupMode === 'max' && (
            <BentoBox span={2} className="space-y-2.5 p-4 text-body-small">
              <p className="font-semibold text-on-surface">
                {t('Stratégie 3 essais (Test max / Compétition)', '3-attempt strategy (Max test / Meet)')}
              </p>
              <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                <div className="rounded-2xl bg-surface-container-lowest/45 p-2.5">
                  <p className="text-[10px] text-outline">{t('1ère barre (91%)', '1st attempt (91%)')}</p>
                  <p className="mt-0.5 text-body-large font-bold text-success">
                    {meetAttempts.openerKg} kg
                  </p>
                </div>
                <div className="rounded-2xl bg-surface-container-lowest/45 p-2.5">
                  <p className="text-[10px] text-outline">{t('2e barre (96%)', '2nd attempt (96%)')}</p>
                  <p className="mt-0.5 text-body-large font-bold text-sky-400">
                    {meetAttempts.secondKg} kg
                  </p>
                </div>
                <div className="rounded-2xl bg-surface-container-lowest/45 p-2.5">
                  <p className="text-[10px] text-outline">{t('3e barre (100%)', '3rd attempt (100%)')}</p>
                  <p className="mt-0.5 text-body-large font-bold text-error">
                    {meetAttempts.thirdKg} kg
                  </p>
                </div>
              </div>
            </BentoBox>
          )}
        </div>
      )}

      {page === 'strength-scores' && (
        <div className="space-y-4">
          <SegmentedControl
            layoutId="score-sex"
            value={scoreSex}
            onChange={setScoreSex}
            options={[
              { value: 'male', label: t('Homme', 'Male') },
              { value: 'female', label: t('Femme', 'Female') },
            ]}
          />

          <BentoBox span={2} className="grid grid-cols-2 gap-3 p-4">
            <label className="rounded-2xl bg-surface-container-lowest/45 p-3">
              <span className="text-label-small text-outline">
                {t('Poids de corps (kg)', 'Bodyweight (kg)')}
              </span>
              <input
                type="number"
                step="0.5"
                value={scoreBw}
                onChange={(e) =>
                  setScoreBw(Math.max(35, parseFloat(e.target.value) || 75))
                }
                className="mt-1 w-full bg-transparent text-headline-small font-bold text-on-surface tabular-nums outline-none"
              />
            </label>
            <label className="rounded-2xl bg-surface-container-lowest/45 p-3">
              <span className="text-label-small text-outline">
                {t('Total SBD ou barre (kg)', 'SBD total or bar (kg)')}
              </span>
              <input
                type="number"
                step="2.5"
                value={scoreTotal}
                onChange={(e) =>
                  setScoreTotal(Math.max(0, parseFloat(e.target.value) || 0))
                }
                className="mt-1 w-full bg-transparent text-headline-small font-bold text-on-surface tabular-nums outline-none"
              />
            </label>
          </BentoBox>

          <BentoBox span={2} className="grid grid-cols-3 gap-2 p-4 text-center tabular-nums">
            <div className="rounded-2xl bg-surface-container-lowest/45 p-3">
              <p className="text-label-small text-outline">DOTS</p>
              <p className="mt-1 text-title-large font-bold text-violet-300">
                {scores.dots}
              </p>
            </div>
            <div className="rounded-2xl bg-surface-container-lowest/45 p-3">
              <p className="text-label-small text-outline">IPF GL</p>
              <p className="mt-1 text-title-large font-bold text-sky-300">
                {scores.ipfGlPoints}
              </p>
            </div>
            <div className="rounded-2xl bg-surface-container-lowest/45 p-3">
              <p className="text-label-small text-outline">{t('Ratio PDC', 'BW ratio')}</p>
              <p className="mt-1 text-title-large font-bold text-on-surface">
                {scores.bodyweightRatio}×
              </p>
            </div>
          </BentoBox>
        </div>
      )}

      {page === 'nutrition' && (
        <div className="space-y-4">
          <SegmentedControl
            layoutId="nutri-sex"
            value={nutriSex}
            onChange={setNutriSex}
            options={[
              { value: 'male', label: t('Homme', 'Male') },
              { value: 'female', label: t('Femme', 'Female') },
            ]}
          />

          <BentoBox span={2} className="space-y-3 p-4 text-body-small">
            <div className="grid grid-cols-3 gap-2">
              <label className="rounded-2xl bg-surface-container-lowest/45 p-2.5">
                <span className="text-[10px] text-outline">{t('Poids (kg)', 'Weight (kg)')}</span>
                <input
                  type="number"
                  step="0.5"
                  value={nutriWeight}
                  onChange={(e) =>
                    setNutriWeight(
                      Math.max(35, parseFloat(e.target.value) || 75),
                    )
                  }
                  className="mt-0.5 w-full bg-transparent text-title-medium font-bold text-on-surface tabular-nums outline-none"
                />
              </label>
              <label className="rounded-2xl bg-surface-container-lowest/45 p-2.5">
                <span className="text-[10px] text-outline">{t('Taille (cm)', 'Height (cm)')}</span>
                <input
                  type="number"
                  value={nutriHeight}
                  onChange={(e) =>
                    setNutriHeight(
                      Math.max(120, parseInt(e.target.value, 10) || 175),
                    )
                  }
                  className="mt-0.5 w-full bg-transparent text-title-medium font-bold text-on-surface tabular-nums outline-none"
                />
              </label>
              <label className="rounded-2xl bg-surface-container-lowest/45 p-2.5">
                <span className="text-[10px] text-outline">{t('Âge (ans)', 'Age (years)')}</span>
                <input
                  type="number"
                  value={nutriAge}
                  onChange={(e) =>
                    setNutriAge(
                      Math.max(14, parseInt(e.target.value, 10) || 25),
                    )
                  }
                  className="mt-0.5 w-full bg-transparent text-title-medium font-bold text-on-surface tabular-nums outline-none"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="text-on-surface-variant">{t("Niveau d'activité", 'Activity level')}</span>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { factor: 1.2, label: t('Sédentaire', 'Sedentary') },
                  { factor: 1.375, label: t('1–2 sé./sem', '1–2 workouts/wk') },
                  { factor: 1.55, label: t('3–5 sé./sem', '3–5 workouts/wk') },
                  { factor: 1.725, label: t('6+ / intense', '6+ / intense') },
                ].map((act) => (
                  <button
                    key={act.factor}
                    type="button"
                    onClick={() => setActivityFactor(act.factor)}
                    className={cn(
                      'rounded-xl border px-1.5 py-2 text-[10px] font-semibold',
                      activityFactor === act.factor
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-outline-variant/50 bg-surface-container-lowest/45 text-on-surface-variant',
                    )}
                  >
                    {act.label}
                  </button>
                ))}
              </div>
            </div>
          </BentoBox>

          <BentoBox span={2} className="space-y-3 p-4 text-body-small tabular-nums">
            <p className="font-semibold text-on-surface">
              {t('Besoins journaliers estimés', 'Estimated daily needs')}
            </p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-surface-container-lowest/45 p-2.5">
                <p className="text-[10px] text-outline">{t('Sèche (-350)', 'Cut (-350)')}</p>
                <p className="mt-0.5 text-body-large font-bold text-warning">
                  {formatFrenchNumber(nutrition.cutKcal)}
                </p>
                <p className="text-[10px] text-outline">kcal</p>
              </div>
              <div className="rounded-2xl border border-success/30 bg-success/10 p-2.5">
                <p className="text-[10px] text-success">{t('Maintien', 'Maintenance')}</p>
                <p className="mt-0.5 text-body-large font-bold text-on-surface">
                  {formatFrenchNumber(nutrition.maintenanceKcal)}
                </p>
                <p className="text-[10px] text-on-surface-variant">kcal</p>
              </div>
              <div className="rounded-2xl bg-surface-container-lowest/45 p-2.5">
                <p className="text-[10px] text-outline">{t('Masse (+300)', 'Bulk (+300)')}</p>
                <p className="mt-0.5 text-body-large font-bold text-sky-300">
                  {formatFrenchNumber(nutrition.bulkKcal)}
                </p>
                <p className="text-[10px] text-outline">kcal</p>
              </div>
            </div>

            <div className="rounded-2xl bg-surface-container-lowest/45 p-3">
              <p className="mb-1.5 text-label-small text-on-surface-variant">
                {t('Protéines recommandées (musculation)', 'Recommended protein (strength training)')}
              </p>
              <div className="flex items-center justify-between">
                <span className="text-on-surface-variant">
                  {t('1,6 g/kg :', '1.6 g/kg:')}{' '}
                  <strong className="text-on-surface">{nutrition.proteinMinG} g</strong>
                </span>
                <span className="text-success">
                  {t('2,0 g/kg :', '2.0 g/kg:')}{' '}
                  <strong className="text-on-surface">
                    {nutrition.proteinOptimalG} g
                  </strong>
                </span>
                <span className="text-on-surface-variant">
                  {t('2,2 g/kg :', '2.2 g/kg:')}{' '}
                  <strong className="text-on-surface">
                    {nutrition.proteinHighG} g
                  </strong>
                </span>
              </div>
            </div>
          </BentoBox>
        </div>
      )}
    </div>
  )
}
