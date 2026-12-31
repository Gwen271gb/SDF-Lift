import { useState } from 'react'
import { chartColors } from '@/theme/dataColors'
import { Scale, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { BentoLineChart } from '@/components/charts/BentoLineChart'
import { Sheet, SheetHeader } from '@/components/ui/Sheet'
import { useI18n } from '@/lib/i18n'
import { toLocalIso } from '@/lib/clock'
import { useAppData } from '@/store/AppDataContext'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'

function formatDay(date: string, lang: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function formatShort(date: string, lang: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', {
    day: 'numeric',
    month: 'short',
  })
}

interface BodyweightDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function BodyweightDrawer({ open, onOpenChange }: BodyweightDrawerProps) {
  const { bodyweightKg, bodyweightLog, addBodyweightEntry, deleteBodyweightEntry } =
    useAppData()
  const { t, lang } = useI18n()
  const [value, setValue] = useState('')

  const parsed = parseFloat(value.replace(',', '.'))
  const valid = Number.isFinite(parsed) && parsed >= 20 && parsed <= 400

  const submit = () => {
    if (!valid) return
    addBodyweightEntry(Math.round(parsed * 10) / 10, toLocalIso(new Date()).slice(0, 10))
    setValue('')
    toast.success(t('Poids enregistré', 'Weight saved'))
  }

  const chartData = bodyweightLog.map((e) => ({
    label: formatShort(e.date, lang),
    current: e.kg,
  }))
  const reversed = [...bodyweightLog].reverse()

  return (
    <Sheet open={open} onOpenChange={onOpenChange} maxHeight="88dvh">
      <SheetHeader
        icon={Scale}
        title={t('Poids de corps', 'Bodyweight')}
        description={t('Historique du poids de corps', 'Bodyweight history')}
      />

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-4">
        <div className="bento-surface flex items-center gap-3 rounded-[22px] p-3">
          <div className="flex min-w-0 flex-1 items-baseline gap-1.5 px-2">
            <input
              type="text"
              inputMode="decimal"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
              placeholder={String(bodyweightKg)}
              aria-label={t('Poids du jour en kg', "Today's weight in kg")}
              className="w-full min-w-0 bg-transparent text-headline-large font-bold text-on-surface tabular-nums outline-none placeholder:text-outline-variant"
            />
            <span className="text-body-medium font-medium text-on-surface-variant">kg</span>
          </div>
          <Button
            size="md"
            onClick={submit}
            disabled={!valid}
          >
            {t('Ajouter', 'Add')}
          </Button>
        </div>

        {bodyweightLog.length === 0 ? (
          <EmptyState
            compact
            icon={Scale}
            title={t("Aucune pesée pour l'instant", 'No entries yet')}
            description={t(
              'Ajoute ton poids du jour pour suivre ton évolution.',
              'Add today’s weight to track your progress.',
            )}
          />
        ) : (
          <>
            {bodyweightLog.length >= 2 && (
              <div className="bento-surface rounded-[22px] p-3 pt-4">
                <BentoLineChart
                  data={chartData}
                  color={chartColors.primary}
                  primaryLabel={t('Poids', 'Weight')}
                  yScale="tight"
                  height={160}
                  formatAxis={(v) => `${Math.round(v * 10) / 10}`}
                  formatTooltip={(v) => `${v} kg`}
                />
              </div>
            )}
            <ul className="m3-list">
              {reversed.map((e) => (
                <li
                  key={e.date}
                  className="flex items-center justify-between px-4 py-3"
                >
                  <span className="text-body-medium text-on-surface-variant">
                    {formatDay(e.date, lang)}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="text-body-medium font-semibold text-on-surface tabular-nums">
                      {e.kg} kg
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteBodyweightEntry(e.date)}
                      aria-label={t('Supprimer cette pesée', 'Delete this entry')}
                      className="-my-2 -mr-2 flex h-11 w-11 items-center justify-center rounded-full text-outline active:bg-on-surface/[0.06] active:text-error"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Sheet>
  )
}
