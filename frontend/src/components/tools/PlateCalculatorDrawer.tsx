import { useI18n } from '@/lib/i18n'
import { useEffect, useMemo, useState } from 'react'
import { Disc, Minus, Plus, X } from 'lucide-react'
import { Drawer } from 'vaul'
import { AppDrawerPortal } from '@/components/layout/AppDrawerPortal'
import { BARBELL_OPTIONS, computeBarbellPlates } from '@/lib/workoutTools'
import { cn } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'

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
    <div className="space-y-4">
      {/* Saisie charge cible */}
      <div className="bento-surface flex items-center justify-between rounded-[22px] p-4">
        <button
          type="button"
          onClick={() => setTargetWeight((w) => Math.max(0, w - 2.5))}
          aria-label={t('Diminuer de 2.5 kg', 'Decrease by 2.5 kg')}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.08] text-white active:scale-90"
        >
          <Minus className="h-4 w-4" />
        </button>
        <div className="text-center">
          <p className="text-[11px] text-zinc-500">{t('Charge totale cible', 'Target total weight')}</p>
          <div className="mt-0.5 flex items-baseline justify-center gap-1">
            <input
              type="number"
              step="0.5"
              inputMode="decimal"
              value={targetWeight}
              onChange={(e) =>
                setTargetWeight(Math.max(0, parseFloat(e.target.value) || 0))
              }
              className="w-20 bg-transparent text-center text-[28px] font-bold text-white tabular-nums outline-none"
            />
            <span className="text-sm font-medium text-zinc-400">kg</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setTargetWeight((w) => w + 2.5)}
          aria-label={t('Augmenter de 2.5 kg', 'Increase by 2.5 kg')}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.08] text-white active:scale-90"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* Choix de la barre */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {BARBELL_OPTIONS.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => setBarWeight(b.weightKg)}
            className={cn(
              'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
              barWeight === b.weightKg
                ? 'border-white bg-white text-black'
                : 'border-white/[0.08] bg-[#141416] text-zinc-300',
            )}
          >
            {b.label}
          </button>
        ))}
      </div>

      {/* Représentation visuelle des disques d'un côté de la barre */}
      <div className="bento-surface space-y-3 rounded-[22px] p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-white">
            {t('Disques par côté', 'Plates per side')}
          </span>
          <span className="text-zinc-400 tabular-nums">
            {t('Total réel :', 'Actual total:')}{' '}
            <strong className="text-white">
              {breakdown.achievableTotalKg} kg
            </strong>
          </span>
        </div>

        <div className="flex min-h-[84px] items-center justify-center gap-1.5 rounded-2xl bg-black/55 px-4 py-3">
          {/* Barre */}
          <div className="h-3 w-10 rounded-l-full bg-zinc-500" />
          <div className="h-6 w-2 rounded-sm bg-zinc-400" />

          {breakdown.perSidePlates.length === 0 ? (
            <span className="px-3 text-xs text-zinc-500">
              {t('Barre seule (aucun disque)', 'Bar only (no plates)')}
            </span>
          ) : (
            breakdown.perSidePlates.flatMap((group) =>
              Array.from({ length: group.count }, (_, idx) => {
                const heightPx =
                  group.weightKg >= 20
                    ? 56
                    : group.weightKg >= 15
                      ? 48
                      : group.weightKg >= 10
                        ? 42
                        : group.weightKg >= 5
                          ? 34
                          : 26
                const bg = PLATE_COLORS[group.weightKg] ?? '#94a3b8'
                return (
                  <div
                    key={`${group.weightKg}-${idx}`}
                    style={{ height: heightPx, backgroundColor: bg }}
                    className="flex min-w-[20px] items-center justify-center rounded-md px-1 text-[9px] font-bold text-black shadow-sm tabular-nums"
                  >
                    {group.weightKg}
                  </div>
                )
              }),
            )
          )}

          <div className="h-3 w-8 rounded-r-full bg-zinc-600" />
        </div>

        {breakdown.perSidePlates.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {breakdown.perSidePlates.map((p) => (
              <span
                key={p.weightKg}
                className="rounded-full border border-white/[0.08] bg-black/40 px-2.5 py-1 text-xs font-medium text-white tabular-nums"
              >
                {p.count} × {p.weightKg} kg
              </span>
            ))}
          </div>
        )}

        {breakdown.remainderKg !== 0 && (
          <p className="text-[11px] text-amber-400">
            {t(
              `Écart de ${breakdown.remainderKg} kg avec les disques configurés.`,
              `${breakdown.remainderKg} kg off with the configured plates.`,
            )}
          </p>
        )}
      </div>

      {onApplyWeight && (
        <button
          type="button"
          onClick={() => onApplyWeight(breakdown.achievableTotalKg)}
          className="flex h-12 w-full items-center justify-center rounded-full bg-white text-sm font-semibold text-black active:scale-[0.98]"
        >
          {t(
            `Appliquer ${breakdown.achievableTotalKg} kg à la série`,
            `Apply ${breakdown.achievableTotalKg} kg to the set`,
          )}
        </button>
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
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <AppDrawerPortal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-w-md flex-col rounded-t-[30px] border-t border-white/10 bg-[#0d0d10] px-4 pt-3 pb-safe outline-none">
          <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-white/20" />
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Disc className="h-4 w-4 text-zinc-200" />
              <Drawer.Title className="text-[17px] font-bold text-white">
                {t('Calculateur de disques', 'Plate calculator')}
              </Drawer.Title>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label={t('Fermer', 'Close')}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-zinc-400"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <Drawer.Description className="sr-only">
            {t(
              'Calcul des disques par côté pour une charge cible',
              'Plates-per-side calculation for a target weight',
            )}
          </Drawer.Description>
          <div className="pb-4">
            <PlateCalculatorPanel
              initialWeightKg={initialWeightKg}
              onApplyWeight={(w) => {
                onApplyWeight?.(w)
                onOpenChange(false)
              }}
            />
          </div>
        </Drawer.Content>
      </AppDrawerPortal>
    </Drawer.Root>
  )
}
