import { useState } from 'react'
import { Scale, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Drawer } from 'vaul'
import { AppDrawerPortal } from '@/components/layout/AppDrawerPortal'
import { BentoLineChart } from '@/components/charts/BentoLineChart'
import { useI18n } from '@/lib/i18n'
import { toLocalIso } from '@/lib/clock'
import { useAppData } from '@/store/AppDataContext'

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
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <AppDrawerPortal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88dvh] max-w-md flex-col rounded-t-[30px] border-t border-white/10 bg-[#0d0d10] px-4 pt-3 pb-safe outline-none">
          <div className="mx-auto mb-3 h-1.5 w-11 shrink-0 rounded-full bg-white/20" />
          <div className="mb-3 flex shrink-0 items-center justify-between">
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-zinc-200" />
              <Drawer.Title className="text-[17px] font-bold text-white">
                {t('Poids de corps', 'Bodyweight')}
              </Drawer.Title>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label={t('Fermer', 'Close')}
              className="-my-1.5 flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.06] text-zinc-400 active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <Drawer.Description className="sr-only">
            {t('Historique du poids de corps', 'Bodyweight history')}
          </Drawer.Description>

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
                  className="w-full min-w-0 bg-transparent text-[30px] font-bold text-white tabular-nums outline-none placeholder:text-zinc-700"
                />
                <span className="text-sm font-medium text-zinc-400">kg</span>
              </div>
              <button
                type="button"
                onClick={submit}
                disabled={!valid}
                className="h-12 shrink-0 rounded-full bg-white px-6 text-sm font-semibold text-black transition-opacity active:scale-95 disabled:opacity-30"
              >
                {t('Ajouter', 'Add')}
              </button>
            </div>

            {bodyweightLog.length === 0 ? (
              <p className="px-2 py-8 text-center text-sm text-zinc-500">
                {t(
                  "Aucune pesée pour l'instant. Ajoute ton poids du jour pour suivre ton évolution.",
                  'No entries yet. Add today’s weight to track your progress.',
                )}
              </p>
            ) : (
              <>
                {bodyweightLog.length >= 2 && (
                  <div className="bento-surface rounded-[22px] p-3 pt-4">
                    <BentoLineChart
                      data={chartData}
                      color="#34d399"
                      primaryLabel={t('Poids', 'Weight')}
                      yScale="tight"
                      height={160}
                      formatAxis={(v) => `${Math.round(v * 10) / 10}`}
                      formatTooltip={(v) => `${v} kg`}
                    />
                  </div>
                )}
                <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-[22px] border border-white/[0.06] bg-[#141416]">
                  {reversed.map((e) => (
                    <li
                      key={e.date}
                      className="flex items-center justify-between px-4 py-3"
                    >
                      <span className="text-[13px] text-zinc-400">
                        {formatDay(e.date, lang)}
                      </span>
                      <span className="flex items-center gap-3">
                        <span className="text-[14px] font-semibold text-white tabular-nums">
                          {e.kg} kg
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteBodyweightEntry(e.date)}
                          aria-label={t('Supprimer cette pesée', 'Delete this entry')}
                          className="-my-2 -mr-2 flex h-11 w-11 items-center justify-center rounded-full text-zinc-500 active:bg-white/[0.06] active:text-red-400"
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
        </Drawer.Content>
      </AppDrawerPortal>
    </Drawer.Root>
  )
}
