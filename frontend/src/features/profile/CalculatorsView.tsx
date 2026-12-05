import { useMemo, useState, type ElementType } from 'react'
import {
  Award,
  BarChart3,
  Disc,
  Dumbbell,
  Flame,
  HelpCircle,
  Minus,
  Plus,
  TrendingUp,
  Trophy,
} from 'lucide-react'
import { PlateCalculatorPanel } from '@/components/tools/PlateCalculatorDrawer'
import { IconButton } from '@/components/ui/IconButton'
import { MaterialShape, type MaterialShapeName } from '@/components/ui/MaterialShape'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { estimateOneRepMax } from '@/lib/statsEngine'
import { usePageMotionKey } from '@/lib/pageMotion'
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
  usePageMotionKey(page)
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

      {/* Hub: big colored tiles with Material shapes, two per row */}
      {page === 'hub' && (
        <div className="space-y-5">
          {HUB_GROUPS.map((group, gi) => (
            <section key={group.title} className="space-y-3">
              <SectionHeader className="px-0" title={isEn ? group.titleEn : group.title} />
              <div className="grid grid-cols-2 gap-2">
                {group.items.map((item, ii) => {
                  const Icon = item.icon
                  const helpOpen = openHelpId === item.id
                  const tone = HUB_TONES[(gi * 2 + ii) % HUB_TONES.length]
                  const single = group.items.length === 1
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        'relative flex flex-col rounded-[28px]',
                        tone.bg,
                        (single || helpOpen) && 'col-span-2',
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setPage(item.id)}
                        className="state-layer flex min-h-[148px] flex-1 flex-col justify-between gap-4 rounded-[28px] p-4 text-left"
                      >
                        <MaterialShape
                          shape={tone.shape}
                          fill={tone.shapeFill}
                          className={cn('h-14 w-14', tone.iconText)}
                        >
                          <Icon className="h-6 w-6" />
                        </MaterialShape>
                        <span className="pr-6">
                          <span className="block text-title-medium-emphasized">
                            {isEn ? item.labelEn : item.label}
                          </span>
                          <span className="mt-0.5 block text-body-small opacity-80">
                            {isEn ? item.subtitleEn : item.subtitle}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpenHelpId((cur) => (cur === item.id ? null : item.id))}
                        aria-label={t(`Aide ${item.label}`, `Help ${item.labelEn}`)}
                        aria-expanded={helpOpen}
                        className="state-layer absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full opacity-80"
                      >
                        <HelpCircle className="h-5 w-5" />
                      </button>
                      {helpOpen && (
                        <p className="mx-3 mb-3 rounded-[20px] bg-surface/40 px-4 py-3 text-body-medium">
                          {isEn ? item.helpTextEn : item.helpText}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {page === 'plates' && <PlateCalculatorPanel initialWeightKg={100} />}

      {page === '1rm' && (
        <div className="space-y-3">
          <ResultHero
            label={`${t('1RM estimé', 'Estimated 1RM')} · ${settings.oneRmFormula === 'brzycki' ? 'Brzycki' : 'Epley'}`}
            value={est1RM}
            unit="kg"
            shape="cookie9"
          />
          <div className="grid grid-cols-2 gap-2">
            <NumberStepper label={t('Charge', 'Weight')} unit="kg" value={calcWeight} step={2.5} min={0} onChange={setCalcWeight} />
            <NumberStepper label={t('Répétitions', 'Reps')} value={calcReps} step={1} min={1} max={30} onChange={setCalcReps} />
          </div>
          <SectionHeader className="px-0 pt-2" title={t('Table des pourcentages', 'Percentage table')} />
          <div className="m3-list">
            {PCT_TABLE.map((pct) => (
              <div key={pct} className="relative flex min-h-14 items-center justify-between gap-3 px-4 tabular-nums">
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 bg-primary-container/60"
                  style={{ width: `${pct}%` }}
                />
                <span className="relative rounded-full bg-primary px-2.5 py-0.5 text-label-large-emphasized text-on-primary">
                  {pct}%
                </span>
                <span className="relative text-title-large-emphasized text-on-surface">
                  {Math.round(((est1RM * pct) / 100) * 2) / 2} <span className="text-body-medium text-on-surface-variant">kg</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {page === 'rpe' && (
        <div className="space-y-3">
          <ResultHero
            label={`${t('1RM du jour', "Today's 1RM")} · ${rpeResult.pctUsed}% ${t('utilisés', 'used')}`}
            value={rpeResult.estimated1RM}
            unit="kg"
            shape="clover4"
            tone="tertiary"
          />
          <div className="grid grid-cols-2 gap-2">
            <NumberStepper label={t('Charge', 'Weight')} unit="kg" value={rpeWeight} step={2.5} min={0} onChange={setRpeWeight} />
            <NumberStepper label={t('Répétitions', 'Reps')} value={rpeReps} step={1} min={1} max={12} onChange={setRpeReps} />
          </div>
          <div className="space-y-3 rounded-[28px] bg-surface-container p-4">
            <div className="flex items-center justify-between">
              <span className="text-title-medium-emphasized text-on-surface">{t('RPE ressenti', 'Perceived RPE')}</span>
              <span className="rounded-full bg-tertiary-container px-3 py-1 text-label-large-emphasized text-on-tertiary-container tabular-nums">
                RIR {Math.max(0, 10 - rpeVal)}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {RPE_VALUES.slice(0, 5).concat(RPE_VALUES.slice(5)).map((val) => {
                const active = rpeVal === val
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setRpeVal(val)}
                    aria-pressed={active}
                    className={cn(
                      'state-layer h-12 text-title-medium-emphasized tabular-nums transition-[border-radius,background-color] duration-200',
                      active ? 'rounded-[14px] bg-primary text-on-primary' : 'rounded-full bg-surface-container-highest text-on-surface',
                    )}
                  >
                    {val}
                  </button>
                )
              })}
            </div>
          </div>

          <SectionHeader
            className="px-0 pt-2"
            title={t('Charges cibles', 'Target weights')}
            subtitle={t(`Reps × RPE, arrondi ${settings.weightRoundStepKg} kg`, `Reps × RPE, rounded to ${settings.weightRoundStepKg} kg`)}
          />
          <div className="m3-list tabular-nums">
            <div className="grid grid-cols-5 items-center px-4 py-2 text-center text-label-large-emphasized text-on-surface-variant">
              <span className="text-left">Reps</span>
              <span>RPE 10</span>
              <span>RPE 9</span>
              <span>RPE 8</span>
              <span>RPE 7</span>
            </div>
            {rpeResult.matrix.map((row) => (
              <div key={row.reps} className="grid min-h-12 grid-cols-5 items-center px-4 text-center">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary-container text-label-large-emphasized text-on-secondary-container">
                  {row.reps}
                </span>
                <span className="text-title-small-emphasized text-primary">{row.rpe10Kg}</span>
                <span className="text-title-small-emphasized text-on-surface">{row.rpe9Kg}</span>
                <span className="text-title-small-emphasized text-on-surface">{row.rpe8Kg}</span>
                <span className="text-title-small text-on-surface-variant">{row.rpe7Kg}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {page === 'warmup-max' && (
        <div className="space-y-3">
          <SegmentedControl
            layoutId="warmup-max-mode"
            value={warmupMode}
            onChange={setWarmupMode}
            options={[
              { value: 'max', label: t('Tentative Max (1RM)', 'Max attempt (1RM)') },
              { value: 'working', label: t('Série de travail', 'Working set') },
            ]}
          />
          <NumberStepper
            large
            label={warmupMode === 'max' ? t('Barre maximale visée', 'Target max weight') : t('Charge de travail visée', 'Target working weight')}
            unit="kg"
            value={warmupTarget}
            step={2.5}
            min={0}
            onChange={setWarmupTarget}
          />
          <SectionHeader className="px-0 pt-2" title={t('Montée en charge', 'Ramp-up')} />
          <div className="m3-list tabular-nums">
            {warmupSteps.map((step) => (
              <div key={step.stepNumber} className="flex min-h-16 items-center gap-3 px-4">
                <MaterialShape shape="cookie6" fill="fill-secondary-container" className="h-10 w-10 shrink-0 text-label-large-emphasized text-on-secondary-container">
                  {step.stepNumber}
                </MaterialShape>
                <span className="min-w-0 flex-1">
                  <span className="block text-title-medium-emphasized text-on-surface">
                    {step.weightKg} kg × {step.reps}
                  </span>
                  <span className="block text-body-small text-on-surface-variant">
                    {t('Échauffement', 'Warm-up')} · {step.percent}%
                  </span>
                </span>
              </div>
            ))}
            {warmupMode === 'max' && (
              <div className="flex min-h-16 items-center gap-3 bg-primary-container! px-4 text-on-primary-container">
                <MaterialShape shape="sunny" fill="fill-primary" className="h-10 w-10 shrink-0 text-on-primary">
                  <Trophy className="h-5 w-5" />
                </MaterialShape>
                <span className="min-w-0 flex-1">
                  <span className="block text-title-medium-emphasized">{warmupTarget} kg × 1</span>
                  <span className="block text-body-small opacity-80">{t('Tentative PR · 100%', 'PR attempt · 100%')}</span>
                </span>
              </div>
            )}
          </div>

          {warmupMode === 'max' && (
            <>
              <SectionHeader className="px-0 pt-2" title={t('Stratégie 3 essais', '3-attempt strategy')} subtitle={t('Test max ou compétition', 'Max test or meet')} />
              <FigureTiles
                items={[
                  { label: t('1ère barre · 91%', '1st · 91%'), value: `${meetAttempts.openerKg}`, unit: 'kg' },
                  { label: t('2e barre · 96%', '2nd · 96%'), value: `${meetAttempts.secondKg}`, unit: 'kg' },
                  { label: t('3e barre · 100%', '3rd · 100%'), value: `${meetAttempts.thirdKg}`, unit: 'kg', highlight: true },
                ]}
              />
            </>
          )}
        </div>
      )}

      {page === 'strength-scores' && (
        <div className="space-y-3">
          <SegmentedControl
            layoutId="score-sex"
            value={scoreSex}
            onChange={setScoreSex}
            options={[
              { value: 'male', label: t('Homme', 'Male') },
              { value: 'female', label: t('Femme', 'Female') },
            ]}
          />
          <ResultHero label="DOTS" value={scores.dots} shape="softBurst" tone="tertiary" />
          <FigureTiles
            items={[
              { label: 'IPF GL', value: `${scores.ipfGlPoints}` },
              { label: t('Ratio poids de corps', 'Bodyweight ratio'), value: `${scores.bodyweightRatio}×` },
            ]}
          />
          <div className="grid grid-cols-2 gap-2">
            <NumberStepper label={t('Poids de corps', 'Bodyweight')} unit="kg" value={scoreBw} step={0.5} min={35} onChange={setScoreBw} />
            <NumberStepper label={t('Total SBD', 'SBD total')} unit="kg" value={scoreTotal} step={2.5} min={0} onChange={setScoreTotal} />
          </div>
        </div>
      )}

      {page === 'nutrition' && (
        <div className="space-y-3">
          <SegmentedControl
            layoutId="nutri-sex"
            value={nutriSex}
            onChange={setNutriSex}
            options={[
              { value: 'male', label: t('Homme', 'Male') },
              { value: 'female', label: t('Femme', 'Female') },
            ]}
          />
          <ResultHero
            label={t('Maintien · kcal par jour', 'Maintenance · kcal per day')}
            value={formatFrenchNumber(nutrition.maintenanceKcal)}
            shape="flower"
          />
          <FigureTiles
            items={[
              { label: t('Sèche · −350', 'Cut · −350'), value: formatFrenchNumber(nutrition.cutKcal), unit: 'kcal' },
              { label: t('Masse · +300', 'Bulk · +300'), value: formatFrenchNumber(nutrition.bulkKcal), unit: 'kcal' },
            ]}
          />
          <SectionHeader className="px-0 pt-2" title={t('Protéines', 'Protein')} subtitle={t('Recommandé en musculation', 'Recommended for strength training')} />
          <FigureTiles
            items={[
              { label: '1,6 g/kg', value: `${nutrition.proteinMinG}`, unit: 'g' },
              { label: '2,0 g/kg', value: `${nutrition.proteinOptimalG}`, unit: 'g', highlight: true },
              { label: '2,2 g/kg', value: `${nutrition.proteinHighG}`, unit: 'g' },
            ]}
          />
          <SectionHeader className="px-0 pt-2" title={t('Toi', 'You')} />
          <div className="grid grid-cols-2 gap-2">
            <NumberStepper label={t('Poids', 'Weight')} unit="kg" value={nutriWeight} step={0.5} min={35} onChange={setNutriWeight} />
            <NumberStepper label={t('Taille', 'Height')} unit="cm" value={nutriHeight} step={1} min={120} max={230} onChange={setNutriHeight} />
            <NumberStepper label={t('Âge', 'Age')} unit={t('ans', 'yrs')} value={nutriAge} step={1} min={14} max={99} onChange={setNutriAge} />
          </div>
          <div className="space-y-3 rounded-[28px] bg-surface-container p-4">
            <span className="text-title-medium-emphasized text-on-surface">{t("Niveau d'activité", 'Activity level')}</span>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { factor: 1.2, label: t('Sédentaire', 'Sedentary') },
                { factor: 1.375, label: t('1–2 séances / sem', '1–2 workouts / wk') },
                { factor: 1.55, label: t('3–5 séances / sem', '3–5 workouts / wk') },
                { factor: 1.725, label: t('6+ / intense', '6+ / intense') },
              ].map((act) => (
                <button
                  key={act.factor}
                  type="button"
                  onClick={() => setActivityFactor(act.factor)}
                  aria-pressed={activityFactor === act.factor}
                  className={cn(
                    'state-layer min-h-12 px-3 text-label-large-emphasized transition-[border-radius,background-color] duration-200',
                    activityFactor === act.factor
                      ? 'rounded-[14px] bg-primary text-on-primary'
                      : 'rounded-full bg-surface-container-highest text-on-surface',
                  )}
                >
                  {act.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const HUB_TONES: Array<{ bg: string; shape: MaterialShapeName; shapeFill: string; iconText: string }> = [
  { bg: 'bg-primary-container text-on-primary-container', shape: 'cookie9', shapeFill: 'fill-primary', iconText: 'text-on-primary' },
  { bg: 'bg-tertiary-container text-on-tertiary-container', shape: 'clover4', shapeFill: 'fill-tertiary', iconText: 'text-on-tertiary' },
  { bg: 'bg-secondary-container text-on-secondary-container', shape: 'sunny', shapeFill: 'fill-secondary', iconText: 'text-on-secondary' },
  { bg: 'bg-surface-container-high text-on-surface', shape: 'flower', shapeFill: 'fill-primary', iconText: 'text-on-primary' },
]

/** Big result card: label, huge value and a slowly spinning Material shape. */
function ResultHero({
  label,
  value,
  unit,
  shape,
  tone = 'primary',
}: {
  label: string
  value: number | string
  unit?: string
  shape: MaterialShapeName
  tone?: 'primary' | 'tertiary'
}) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-[32px] p-5',
        tone === 'primary' ? 'bg-primary-container text-on-primary-container' : 'bg-tertiary-container text-on-tertiary-container',
      )}
    >
      <MaterialShape
        shape={shape}
        spin
        fill={tone === 'primary' ? 'fill-primary/25' : 'fill-tertiary/25'}
        className="pointer-events-none absolute -top-8 -right-8 h-40 w-40"
      />
      <p className="relative text-title-medium-emphasized opacity-90">{label}</p>
      <p className="relative mt-1 flex items-baseline gap-2 tabular-nums">
        <span className="text-display-large-emphasized leading-none">{value}</span>
        {unit && <span className="text-headline-small-emphasized opacity-80">{unit}</span>}
      </p>
    </div>
  )
}

/** Number field as an Expressive stepper: label, big value, round − / + buttons. */
function NumberStepper({
  label,
  value,
  onChange,
  step,
  min = 0,
  max = 9999,
  unit,
  large = false,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  step: number
  min?: number
  max?: number
  unit?: string
  large?: boolean
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 100) / 100))
  return (
    <div className="rounded-[28px] bg-surface-container p-3">
      <p className="px-1 text-label-large text-on-surface-variant">
        {label}
        {unit && <span className="opacity-70"> ({unit})</span>}
      </p>
      <div className="mt-1 flex items-center gap-1.5">
        <IconButton icon={Minus} variant="tonal" size={large ? 'lg' : 'sm'} label={`${label} −`} onClick={() => onChange(clamp(value - step))} />
        <input
          type="number"
          inputMode="decimal"
          step={step}
          value={value}
          aria-label={label}
          onChange={(e) => {
            const parsed = parseFloat(e.target.value)
            onChange(Number.isFinite(parsed) ? clamp(parsed) : min)
          }}
          className={cn(
            'min-w-0 flex-1 bg-transparent text-center text-on-surface tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
            large ? 'text-display-small-emphasized' : 'text-headline-small-emphasized',
          )}
        />
        <IconButton icon={Plus} variant="tonal" size={large ? 'lg' : 'sm'} label={`${label} +`} onClick={() => onChange(clamp(value + step))} />
      </div>
    </div>
  )
}

/** Connected figure tiles (outer corners large, inner corners small). */
function FigureTiles({
  items,
}: {
  items: Array<{ label: string; value: string; unit?: string; highlight?: boolean }>
}) {
  return (
    <div className="flex gap-[3px] tabular-nums">
      {items.map((item, i) => (
        <div
          key={item.label}
          className={cn(
            'min-w-0 flex-1 px-4 py-3',
            item.highlight ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface',
            i === 0 ? 'rounded-l-[24px]' : 'rounded-l-[6px]',
            i === items.length - 1 ? 'rounded-r-[24px]' : 'rounded-r-[6px]',
          )}
        >
          <p className="truncate text-headline-small-emphasized">
            {item.value}
            {item.unit && <span className="text-body-medium opacity-75"> {item.unit}</span>}
          </p>
          <p className={cn('truncate text-label-medium', item.highlight ? 'opacity-85' : 'text-on-surface-variant')}>{item.label}</p>
        </div>
      ))}
    </div>
  )
}
