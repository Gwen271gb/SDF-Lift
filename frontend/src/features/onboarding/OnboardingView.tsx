import { useRef, useState } from 'react'
import { ArrowRight, Minus, Plus, Sparkles, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { parseStrengthLogCsv, type CsvImportResult } from '@/lib/csvExchange'
import { AuthDrawer } from '@/features/auth/AuthDrawer'
import { useI18n } from '@/lib/i18n'
import { useAppData } from '@/store/AppDataContext'

/**
 * Premier lancement : prénom, poids, objectif hebdo, puis
 * compte vierge / import StrengthLog (CSV) / exploration de la démo.
 */
export function OnboardingView() {
  const { completeOnboarding, settings, updateSettings } = useAppData()
  const { t, lang } = useI18n()
  const [displayName, setDisplayName] = useState('')
  const [bodyweight, setBodyweight] = useState('75')
  const [weeklyGoal, setWeeklyGoal] = useState(settings.weeklyWorkoutGoal ?? 4)
  const [importResult, setImportResult] = useState<CsvImportResult | null>(null)
  const [authOpen, setAuthOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const profile = () => ({
    displayName,
    bodyweightKg: Math.min(250, Math.max(35, parseFloat(bodyweight.replace(',', '.')) || 75)),
    weeklyWorkoutGoal: weeklyGoal,
  })

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const parsed = parseStrengthLogCsv(await file.text())
      if (parsed.workouts.length === 0) {
        toast.error(t('Aucune séance trouvée dans ce fichier', 'No workout found in this file'))
        return
      }
      setImportResult(parsed)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('Fichier illisible', 'Unreadable file'))
    }
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col px-5 pt-safe pb-10">
      <div className="flex justify-end pt-3">
        <div className="flex rounded-full border border-white/[0.08] bg-white/[0.03] p-0.5 text-[11px] font-semibold">
          {(['fr', 'en'] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => updateSettings({ language: l })}
              className={
                lang === l
                  ? 'rounded-full bg-white px-2.5 py-1 text-black'
                  : 'rounded-full px-2.5 py-1 text-zinc-500'
              }
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <header className="pt-8 pb-8">
        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-[18px] border border-white/[0.12] bg-[#0d0d10] text-lg font-extrabold text-white">
          SL
        </div>
        <h1 className="text-[30px] font-bold leading-tight tracking-tight text-white">
          {t('Bienvenue sur SDF Lift', 'Welcome to SDF Lift')}
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-zinc-400">
          {t(
            'Ton carnet de muscu : séances, chrono de repos, records et progression. Même sans réseau.',
            'Your lifting log: workouts, rest timer, PRs and progress. Even offline.',
          )}
        </p>
      </header>

      <section className="space-y-px overflow-hidden rounded-[22px] border border-white/[0.08] bg-[#141416]">
        <label className="flex items-center justify-between gap-3 px-4 py-3.5">
          <span className="text-[14px] text-zinc-300">{t('Prénom', 'Name')}</span>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value.slice(0, 24))}
            placeholder={t('Optionnel', 'Optional')}
            autoComplete="given-name"
            className="w-40 bg-transparent text-right text-[14px] font-semibold text-white outline-none placeholder:font-normal placeholder:text-zinc-600"
          />
        </label>
        <label className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-4 py-3.5">
          <span className="text-[14px] text-zinc-300">{t('Poids de corps', 'Bodyweight')}</span>
          <span className="flex items-center gap-1">
            <input
              type="text"
              inputMode="decimal"
              value={bodyweight}
              onChange={(e) => setBodyweight(e.target.value.replace(/[^\d.,]/g, '').slice(0, 5))}
              className="w-16 bg-transparent text-right text-[14px] font-semibold text-white tabular-nums outline-none"
            />
            <span className="text-[13px] text-zinc-500">kg</span>
          </span>
        </label>
        <div className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-4 py-2.5">
          <div>
            <p className="text-[14px] text-zinc-300">{t('Objectif', 'Goal')}</p>
            <p className="text-[11px] text-zinc-600">{t('séances / semaine', 'workouts / week')}</p>
          </div>
          <div className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-black/40 p-1">
            <button
              type="button"
              aria-label={t('Diminuer', 'Decrease')}
              onClick={() => setWeeklyGoal((g) => Math.max(1, g - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 active:bg-white/10"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="w-6 text-center text-[14px] font-semibold text-white tabular-nums">
              {weeklyGoal}
            </span>
            <button
              type="button"
              aria-label={t('Augmenter', 'Increase')}
              onClick={() => setWeeklyGoal((g) => Math.min(14, g + 1))}
              className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 active:bg-white/10"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      <div className="mt-auto space-y-3 pt-10">
        {importResult ? (
          <div className="rounded-[22px] border border-emerald-400/25 bg-emerald-400/[0.06] p-4">
            <p className="text-[14px] font-semibold text-white">
              {t(
                `${importResult.workouts.length} séances · ${importResult.setsCount} séries détectées`,
                `${importResult.workouts.length} workouts · ${importResult.setsCount} sets found`,
              )}
            </p>
            {importResult.newCustomExercises.length > 0 && (
              <p className="mt-0.5 text-[12px] text-zinc-400">
                {t(
                  `${importResult.newCustomExercises.length} exercices inconnus seront créés comme exercices perso`,
                  `${importResult.newCustomExercises.length} unknown exercises will be created as custom`,
                )}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setImportResult(null)}
                className="h-11 flex-1 rounded-full border border-white/[0.1] text-[13px] font-semibold text-zinc-300"
              >
                {t('Annuler', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={() =>
                  completeOnboarding({
                    mode: 'import',
                    ...profile(),
                    importedLogs: importResult.workouts,
                    importedCustomExercises: importResult.newCustomExercises,
                  })
                }
                className="h-11 flex-[1.4] rounded-full bg-white text-[13px] font-semibold text-black"
              >
                {t('Importer et commencer', 'Import and start')}
              </button>
            </div>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => completeOnboarding({ mode: 'fresh', ...profile() })}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-white text-[15px] font-semibold text-black active:scale-[0.98]"
            >
              {t('Commencer', 'Get started')}
              <ArrowRight className="h-4 w-4" strokeWidth={2.6} />
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-12 items-center justify-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] text-[13px] font-medium text-zinc-200 active:scale-[0.98]"
              >
                <Upload className="h-4 w-4" />
                {t('Import StrengthLog', 'StrengthLog import')}
              </button>
              <button
                type="button"
                onClick={() => completeOnboarding({ mode: 'demo', ...profile() })}
                className="flex h-12 items-center justify-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] text-[13px] font-medium text-zinc-200 active:scale-[0.98]"
              >
                <Sparkles className="h-4 w-4" />
                {t('Voir la démo', 'Try the demo')}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="mx-auto block px-3 py-2 text-[13px] font-medium text-zinc-400 underline-offset-4 active:text-white"
            >
              {t("J'ai déjà un compte", 'I already have an account')}
            </button>
            <p className="px-2 text-center text-[11px] leading-relaxed text-zinc-600">
              {t(
                'Import : exporte tes données en CSV depuis les paramètres de StrengthLog. Tout reste modifiable ensuite dans le Profil.',
                'Import: export your data as CSV from StrengthLog settings. Everything can be changed later in Profile.',
              )}
            </p>
          </>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={handleFile}
        />
      </div>
      <AuthDrawer open={authOpen} onOpenChange={setAuthOpen} />

    </div>
  )
}
