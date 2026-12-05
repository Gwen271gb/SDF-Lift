import { useI18n } from '@/lib/i18n'
import { useEffect, useMemo, useState } from 'react'
import { Disc, Minus, Plus } from 'lucide-react'
import { BARBELL_OPTIONS, computeBarbellPlates } from '@/lib/workoutTools'
import { cn } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import { Sheet, SheetHeader } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'

const PLATE_COLORS: Record<number, string> = {
  25: '#ef4444',
  20: '#3b82f6',
  15: '#eab308',
  10: '#22c55e',
  5: '#f8fafc',
  2.5: '#a1a1aa',
  1.25: '#71717a',
}

interface PlateCalculatorPanelProps {
  initialWeightKg?: number
  onApplyWeight?: (weightKg: number) => void
}

export function PlateCalculatorPanel({
  initialWeightKg = 80,
  onApplyWeight,
}: PlateCalculatorPanelProps) {
  const { settings } = useAppData()
  const { t } = useI18n()
  const [targetWeight, setTargetWeight] = useState(initialWeightKg)
  const [barWeight, setBarWeight] = useState(settings.defaultBarWeightKg)

  useEffect(() => {
    setTargetWeight(initialWeightKg)
  }, [initialWeightKg])

  const breakdown = useMemo(
    () =>
      computeBarbellPlates(
        targetWeight,
        barWeight,
        settings.availablePlatesKg,
      ),
    [targetWeight, barWeight, settings.availablePlatesKg],
  )

  return (
    <div className="space-y-3">
      {/* Target weight: hero with big round − / + buttons */}
      <div className="relative overflow-hidden rounded-[32px] bg-primary-container p-4 text-on-primary-container">
        <p className="text-center text-title-medium-emphasized opacity-90">
          {t('Charge totale cible', 'Target total weight')}
        </p>
        <div className="mt-2 flex items-center justify-between gap-2">
          <IconButton
            variant="filled"
            size="xl"
            icon={Minus}
            label={t('Diminuer de 2.5 kg', 'Decrease by 2.5 kg')}
            onClick={() => setTargetWeight((w) => Math.max(0, w - 2.5))}
          />
          <div className="flex min-w-0 items-baseline justify-center gap-1">
            <input
              type="number"
              step="0.5"
              inputMode="decimal"
              value={targetWeight}
              aria-label={t('Charge totale cible', 'Target total weight')}
              onChange={(e) =>
                setTargetWeight(Math.max(0, parseFloat(e.target.value) || 0))
              }
              className="w-36 bg-transparent text-center text-display-large-emphasized leading-none tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-headline-small-emphasized opacity-80">kg</span>
          </div>
          <IconButton
            variant="filled"
            size="xl"
            icon={Plus}
            label={t('Augmenter de 2.5 kg', 'Increase by 2.5 kg')}
            onClick={() => setTargetWeight((w) => w + 2.5)}
          />
        </div>
      </div>

      {/* Bar choice: connected button group, selected one morphs to a square */}
      <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
        {BARBELL_OPTIONS.map((b) => {
          const active = barWeight === b.weightKg
          return (
            <button
              key={b.id}
              type="button"
              aria-pressed={active}
              onClick={() => setBarWeight(b.weightKg)}
              className={cn(
                'state-layer h-12 shrink-0 px-4 text-label-large-emphasized transition-[border-radius,background-color] duration-200',
                active
                  ? 'rounded-[14px] bg-primary text-on-primary'
                  : 'rounded-full bg-surface-container-high text-on-surface',
              )}
            >
              {b.label}
            </button>
          )
        })}
      </div>

      {/* One side of the bar, plates to scale */}
      <div className="space-y-4 rounded-[32px] bg-surface-container p-4">
        <div className="flex items-end justify-between gap-2">
          <span className="text-title-large-emphasized text-on-surface">
            {t('Par côté', 'Per side')}
          </span>
          <span className="text-right tabular-nums">
            <span className="block text-label-medium text-on-surface-variant">{t('Total réel', 'Actual total')}</span>
            <span className="text-title-large-emphasized text-primary">{breakdown.achievableTotalKg} kg</span>
          </span>
        </div>

        <div className="flex min-h-[112px] items-center justify-center gap-1 rounded-[24px] bg-surface-container-highest px-4 py-3">
          <div className="h-4 w-10 rounded-l-full bg-outline" />
          <div className="h-8 w-2.5 rounded-[3px] bg-on-surface-variant" />

          {breakdown.perSidePlates.length === 0 ? (
            <span className="px-3 text-body-medium text-on-surface-variant">
              {t('Barre seule (aucun disque)', 'Bar only (no plates)')}
            </span>
          ) : (
            breakdown.perSidePlates.flatMap((group) =>
              Array.from({ length: group.count }, (_, idx) => {
                const heightPx =
                  group.weightKg >= 20
                    ? 84
                    : group.weightKg >= 15
                      ? 72
                      : group.weightKg >= 10
                        ? 62
                        : group.weightKg >= 5
                          ? 48
                          : 36
                const bg = PLATE_COLORS[group.weightKg] ?? '#94a3b8'
                return (
                  <div
                    key={`${group.weightKg}-${idx}`}
                    style={{ height: heightPx, backgroundColor: bg }}
                    className="flex min-w-[26px] items-center justify-center rounded-[8px] px-1 text-label-medium-emphasized text-black/75 tabular-nums"
                  >
                    {group.weightKg}
                  </div>
                )
              }),
            )
          )}

          <div className="h-4 w-8 rounded-r-full bg-outline" />
        </div>

        {breakdown.perSidePlates.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {breakdown.perSidePlates.map((p) => (
              <span
                key={p.weightKg}
                className="flex items-center gap-2 rounded-full bg-surface-container-highest py-1.5 pr-3.5 pl-1.5 text-title-small-emphasized text-on-surface tabular-nums"
              >
                <span
                  className="h-6 w-6 rounded-full"
                  style={{ backgroundColor: PLATE_COLORS[p.weightKg] ?? '#94a3b8' }}
                />
                {p.count} × {p.weightKg} kg
              </span>
            ))}
          </div>
        )}

        {breakdown.remainderKg !== 0 && (
          <p className="rounded-[16px] bg-error-container px-3 py-2 text-body-medium text-on-error-container">
            {t(
              `Écart de ${breakdown.remainderKg} kg avec les disques configurés.`,
              `${breakdown.remainderKg} kg off with the configured plates.`,
            )}
          </p>
        )}
      </div>

      {onApplyWeight && (
        <Button
          size="md"
          fullWidth
          className="h-16 text-title-large-emphasized"
          onClick={() => onApplyWeight(breakdown.achievableTotalKg)}
        >
          {t(
            `Appliquer ${breakdown.achievableTotalKg} kg à la série`,
            `Apply ${breakdown.achievableTotalKg} kg to the set`,
          )}
        </Button>
      )}
    </div>
  )
}

interface PlateCalculatorDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialWeightKg: number
  onApplyWeight?: (weightKg: number) => void
}

export function PlateCalculatorDrawer({
  open,
  onOpenChange,
  initialWeightKg,
  onApplyWeight,
}: PlateCalculatorDrawerProps) {
  const { t } = useI18n()
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetHeader
        icon={Disc}
        title={t('Calculateur de disques', 'Plate calculator')}
        description={t(
        'Calcul des disques par côté pour une charge cible',
        'Plates-per-side calculation for a target weight',
        )}
      />
      <div className="pb-4">
        <PlateCalculatorPanel
          initialWeightKg={initialWeightKg}
          onApplyWeight={(w) => {
            onApplyWeight?.(w)
            onOpenChange(false)
          }}
        />
      </div>
    </Sheet>
  )
}
