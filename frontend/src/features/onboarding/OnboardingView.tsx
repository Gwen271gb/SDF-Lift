import { useRef, useState } from 'react'
import { ArrowRight, Minus, Plus, Sparkles, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { parseStrengthLogCsv, type CsvImportResult } from '@/lib/csvExchange'
import { AuthDrawer } from '@/features/auth/AuthDrawer'
import { useI18n } from '@/lib/i18n'
import { useAppData } from '@/store/AppDataContext'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'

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
        <div className="flex rounded-full border border-outline-variant/50 bg-on-surface/[0.03] p-0.5 text-label-small font-semibold">
          {(['fr', 'en'] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => updateSettings({ language: l })}
              className={
                lang === l
                  ? 'rounded-full bg-primary px-2.5 py-1 text-on-primary'
                  : 'rounded-full px-2.5 py-1 text-outline'
              }
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <header className="pt-8 pb-8">
        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-[18px] border border-outline-variant bg-surface-container-low text-title-medium font-extrabold text-on-surface">
          SL
        </div>
        <h1 className="text-headline-large font-bold leading-tight tracking-tight text-on-surface">
          {t('Bienvenue sur SDF Lift', 'Welcome to SDF Lift')}
        </h1>
        <p className="mt-2 text-body-medium leading-relaxed text-on-surface-variant">
          {t(
            'Ton carnet de muscu : séances, chrono de repos, records et progression. Même sans réseau.',
            'Your lifting log: workouts, rest timer, PRs and progress. Even offline.',
          )}
        </p>
      </header>

      <section className="space-y-px overflow-hidden rounded-[22px] border border-outline-variant/50 bg-surface-container">
        <label className="flex items-center justify-between gap-3 px-4 py-3.5">
          <span className="text-body-medium text-on-surface-variant">{t('Prénom', 'Name')}</span>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value.slice(0, 24))}
            placeholder={t('Optionnel', 'Optional')}
            autoComplete="given-name"
            className="w-40 bg-transparent text-right text-body-medium font-semibold text-on-surface outline-none placeholder:font-normal placeholder:text-outline-variant"
          />
        </label>
        <label className="flex items-center justify-between gap-3 border-t border-outline-variant/50 px-4 py-3.5">
          <span className="text-body-medium text-on-surface-variant">{t('Poids de corps', 'Bodyweight')}</span>
          <span className="flex items-center gap-1">
            <input
              type="text"
              inputMode="decimal"
              value={bodyweight}
              onChange={(e) => setBodyweight(e.target.value.replace(/[^\d.,]/g, '').slice(0, 5))}
              className="w-16 bg-transparent text-right text-body-medium font-semibold text-on-surface tabular-nums outline-none"
            />
            <span className="text-body-medium text-outline">kg</span>
          </span>
        </label>
        <div className="flex items-center justify-between gap-3 border-t border-outline-variant/50 px-4 py-2.5">
          <div>
            <p className="text-body-medium text-on-surface-variant">{t('Objectif', 'Goal')}</p>
            <p className="text-label-small text-outline-variant">{t('séances / semaine', 'workouts / week')}</p>
          </div>
          <div className="flex items-center gap-1 rounded-full border border-outline-variant/50 bg-surface-container-lowest/40 p-1">
            <IconButton
              variant="standard"
              size="sm"
              icon={Minus}
              label={t('Diminuer', 'Decrease')}
              onClick={() => setWeeklyGoal((g) => Math.max(1, g - 1))}
            />
            <span className="w-6 text-center text-body-medium font-semibold text-on-surface tabular-nums">
              {weeklyGoal}
            </span>
            <IconButton
              variant="standard"
              size="sm"
              icon={Plus}
              label={t('Augmenter', 'Increase')}
              onClick={() => setWeeklyGoal((g) => Math.min(14, g + 1))}
            />
          </div>
        </div>
      </section>

      <div className="mt-auto space-y-3 pt-10">
        {importResult ? (
          <div className="rounded-[22px] border border-success/25 bg-success/[0.06] p-4">
            <p className="text-body-medium font-semibold text-on-surface">
              {t(
                `${importResult.workouts.length} séances · ${importResult.setsCount} séries détectées`,
                `${importResult.workouts.length} workouts · ${importResult.setsCount} sets found`,
              )}
            </p>
            {importResult.newCustomExercises.length > 0 && (
              <p className="mt-0.5 text-body-small text-on-surface-variant">
                {t(
                  `${importResult.newCustomExercises.length} exercices inconnus seront créés comme exercices perso`,
                  `${importResult.newCustomExercises.length} unknown exercises will be created as custom`,
                )}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <Button
                variant="outlined"
                size="sm"
                className="flex-1"
                onClick={() => setImportResult(null)}
              >
                {t('Annuler', 'Cancel')}
              </Button>
              <Button
                size="sm"
                className="flex-[1.4]"
                onClick={() =>
                  completeOnboarding({
                    mode: 'import',
                    ...profile(),
                    importedLogs: importResult.workouts,
                    importedCustomExercises: importResult.newCustomExercises,
                  })
                }
              >
                {t('Importer et commencer', 'Import and start')}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Button
              size="md"
              fullWidth
              onClick={() => completeOnboarding({ mode: 'fresh', ...profile() })}
            >
              {t('Commencer', 'Get started')}
              <ArrowRight className="h-4 w-4" strokeWidth={2.6} />
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outlined"
                size="md"
                className="flex"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-4 w-4" />
                {t('Import StrengthLog', 'StrengthLog import')}
              </Button>
              <Button
                variant="outlined"
                size="md"
                className="flex"
                onClick={() => completeOnboarding({ mode: 'demo', ...profile() })}
              >
                <Sparkles className="h-4 w-4" />
                {t('Voir la démo', 'Try the demo')}
              </Button>
            </div>
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="mx-auto block px-3 py-2 text-body-medium font-medium text-on-surface-variant underline-offset-4 active:text-on-surface"
            >
              {t("J'ai déjà un compte", 'I already have an account')}
            </button>
            <p className="px-2 text-center text-label-small leading-relaxed text-outline-variant">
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
