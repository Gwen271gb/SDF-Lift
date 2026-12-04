import { useEffect, useState } from 'react'
import {
  BookOpen,
  Calculator,
  ChevronRight,
  Cloud,
  CloudOff,
  LogOut,
  RefreshCw,
  Dumbbell,
  FolderKanban,
  RotateCcw,
  Scale,
  Settings,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { BentoBox } from '@/components/ui/BentoBox'
import { BodyweightDrawer } from '@/features/profile/BodyweightDrawer'
import { CalculatorsView } from '@/features/profile/CalculatorsView'
import { My1RMsView } from '@/features/profile/My1RMsView'
import { MyExercisesView } from '@/features/profile/MyExercisesView'
import { SettingsView, type SettingsSubPage } from '@/features/profile/SettingsView'
import { ExerciseDetailView } from '@/features/stats/ExerciseDetailView'
import { AuthDrawer } from '@/features/auth/AuthDrawer'
import { AccountSection } from '@/features/auth/AccountSection'
import { FriendsView } from '@/features/friends/FriendsView'
import { useI18n } from '@/lib/i18n'
import { formatAgo } from '@/lib/sync'
import { useAppData } from '@/store/AppDataContext'

export type ProfileSubView =
  | 'root'
  | 'my-1rms'
  | 'my-exercises'
  | 'calculators'
  | 'settings'
  | 'friends'
  | 'exercise-detail'

interface ProfileViewProps {
  initialSubView?: ProfileSubView
  initialSettingsSubPage?: SettingsSubPage
  onOpenLogbook: () => void
  onOpenPrograms: () => void
}

export function ProfileView({
  initialSubView = 'root',
  initialSettingsSubPage = 'root',
  onOpenLogbook,
  onOpenPrograms,
}: ProfileViewProps) {
  const {
    bodyweightKg,
    logs,
    customExercises,
    settings,
    updateSettings,
    dataMode,
    loadDemoData,
    eraseAllData,
    authUsername,
    syncStatus,
    lastSyncedAt,
    syncNow,
    signOut,
  } = useAppData()
  const { t, lang } = useI18n()

  const [subView, setSubView] = useState<ProfileSubView>(initialSubView)
  const [bodyweightOpen, setBodyweightOpen] = useState(false)
  const [inspectExId, setInspectExId] = useState<string>('bench-press')
  // Confirmation en 2 appuis (pas de modale) pour les actions destructrices
  const [pendingAction, setPendingAction] = useState<'demo' | 'erase' | null>(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [confirmLogout, setConfirmLogout] = useState(false)
  useEffect(() => {
    if (!confirmLogout) return
    const timeout = window.setTimeout(() => setConfirmLogout(false), 4000)
    return () => window.clearTimeout(timeout)
  }, [confirmLogout])
  useEffect(() => {
    if (!pendingAction) return
    const timeout = window.setTimeout(() => setPendingAction(null), 4000)
    return () => window.clearTimeout(timeout)
  }, [pendingAction])

  const displayName = settings.displayName?.trim() ?? ''
  const initial = (displayName.charAt(0) || 'S').toUpperCase()

  if (subView === 'my-1rms') {
    return (
      <My1RMsView
        onBack={() => setSubView('root')}
        onOpenExercise={(id) => {
          setInspectExId(id)
          setSubView('exercise-detail')
        }}
      />
    )
  }

  if (subView === 'exercise-detail') {
    return (
      <ExerciseDetailView
        exerciseId={inspectExId}
        initialTab="records"
        onBack={() => setSubView('my-1rms')}
      />
    )
  }

  if (subView === 'friends') {
    return <FriendsView onBack={() => setSubView('root')} />
  }

  if (subView === 'my-exercises') {
    return <MyExercisesView onBack={() => setSubView('root')} />
  }

  if (subView === 'calculators') {
    return <CalculatorsView onBack={() => setSubView('root')} />
  }

  if (subView === 'settings') {
    return (
      <SettingsView
        initialSubPage={initialSettingsSubPage}
        onBack={() => setSubView('root')}
        onOpenCalculators={() => setSubView('calculators')}
      />
    )
  }

  const sections = [
    [
      {
        id: 'friends',
        label: t('Amis', 'Friends'),
        icon: Users,
        onClick: () => setSubView('friends'),
      },
      {
        id: 'my-1rms',
        label: t('Mes 1RM', 'My 1RMs'),
        icon: Trophy,
        onClick: () => setSubView('my-1rms'),
      },
    ],
    [
      {
        id: 'logbook',
        label: t("Journal d'entraînement", 'Training Log'),
        icon: BookOpen,
        onClick: onOpenLogbook,
      },
      {
        id: 'programs',
        label: t('Mes programmes & workouts', 'My Programs & Workouts'),
        icon: FolderKanban,
        onClick: onOpenPrograms,
      },
      {
        id: 'exercises',
        label: t('Mes exercices', 'My Exercises'),
        icon: Dumbbell,
        meta:
          customExercises.length > 0
            ? `${customExercises.length} ${t('perso', 'custom')}`
            : undefined,
        onClick: () => setSubView('my-exercises'),
      },
      {
        id: 'calculators',
        label: t('Calculateurs', 'Calculators'),
        icon: Calculator,
        meta: t('6 outils', '6 tools'),
        onClick: () => setSubView('calculators'),
      },
    ],
  ]

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between pt-1">
        <h1 className="text-[26px] font-bold tracking-tight text-white">
          {t('Mon profil', 'My Profile')}
        </h1>
        <button
          type="button"
          onClick={() => setSubView('settings')}
          aria-label={t('Paramètres globaux', 'Global settings')}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-[#18181b] text-white active:scale-95"
        >
          <Settings className="h-4 w-4" />
        </button>
      </header>

      {dataMode === 'demo' && (
        <BentoBox span={2} className="flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-white">
              {t('Tu explores la démo', 'You are exploring the demo')}
            </p>
            <p className="text-xs text-zinc-500">
              {t(
                'Prêt ? Démarre ton vrai compte (vierge ou import StrengthLog).',
                'Ready? Start your real account (blank or StrengthLog import).',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (pendingAction !== 'erase') {
                setPendingAction('erase')
                return
              }
              setPendingAction(null)
              eraseAllData()
            }}
            className="shrink-0 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-black active:scale-95"
          >
            {pendingAction === 'erase' ? t('Confirmer', 'Confirm') : t('Commencer', 'Start')}
          </button>
        </BentoBox>
      )}

      <BentoBox span={2} className="space-y-3 p-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.08] text-base font-bold text-white">
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <input
              type="text"
              value={settings.displayName ?? ''}
              onChange={(e) => updateSettings({ displayName: e.target.value.slice(0, 24) })}
              placeholder={t('Ton prénom', 'Your name')}
              aria-label={t('Prénom', 'Name')}
              className="w-full bg-transparent text-[16px] font-bold text-white outline-none placeholder:text-zinc-600"
            />
            <p className="text-xs text-zinc-500">
              {logs.length}{' '}
              {t('séances enregistrées', 'logged workouts')}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setBodyweightOpen(true)}
          className="flex w-full items-center justify-between border-t border-white/[0.06] pt-3 text-left active:opacity-70"
        >
          <span className="flex items-center gap-2 text-xs text-zinc-400">
            <Scale className="h-4 w-4" />
            {t('Poids de corps', 'Bodyweight')}
          </span>
          <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
            <span className="tabular-nums">{bodyweightKg} kg</span>
            <ChevronRight className="h-4 w-4 text-zinc-600" />
          </span>
        </button>
      </BentoBox>

      <BodyweightDrawer open={bodyweightOpen} onOpenChange={setBodyweightOpen} />

      <BentoBox span={2} className="space-y-3 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-zinc-300">
            {authUsername ? <Cloud className="h-4 w-4" /> : <CloudOff className="h-4 w-4" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-white">
              {t('Compte & synchro', 'Account & sync')}
            </p>
            {authUsername ? (
              <p
                className="flex items-center gap-1.5 truncate text-xs text-zinc-500"
                data-testid="sync-status"
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 shrink-0 rounded-full',
                    syncStatus === 'idle' && 'bg-emerald-400',
                    syncStatus === 'syncing' && 'animate-pulse bg-sky-400',
                    syncStatus === 'offline' && 'bg-amber-400',
                    (syncStatus === 'error' || syncStatus === 'off') && 'bg-red-400',
                  )}
                />
                <span className="truncate">
                  {authUsername} ·{' '}
                  {syncStatus === 'syncing'
                    ? t('Synchronisation…', 'Syncing…')
                    : syncStatus === 'offline'
                      ? t('Hors ligne', 'Offline')
                      : syncStatus === 'error'
                        ? t('Erreur de synchro', 'Sync error')
                        : dataMode !== 'real'
                          ? t('Synchro en pause (démo)', 'Sync paused (demo)')
                          : lastSyncedAt
                            ? `${t('Synchronisé', 'Synced')} ${formatAgo(lastSyncedAt, Date.now(), lang)}`
                            : t('Pas encore synchronisé', 'Not synced yet')}
                </span>
              </p>
            ) : (
              <p className="text-xs text-zinc-500">
                {t(
                  'Sauvegarde et retrouve tes séances sur tous tes appareils.',
                  'Back up your workouts and access them on all your devices.',
                )}
              </p>
            )}
          </div>
        </div>
        {authUsername ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => syncNow()}
              disabled={syncStatus === 'syncing' || dataMode !== 'real'}
              className="flex h-11 items-center justify-center gap-2 rounded-full bg-white text-[13px] font-semibold text-black active:scale-95 disabled:opacity-40"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', syncStatus === 'syncing' && 'animate-spin')} />
              {t('Synchroniser', 'Sync now')}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!confirmLogout) {
                  setConfirmLogout(true)
                  return
                }
                setConfirmLogout(false)
                void signOut().then((ok) => {
                  if (ok) {
                    toast.success(
                      t('Déconnecté. Tes données sont sauvegardées sur ton compte.', 'Signed out. Your data is saved to your account.'),
                    )
                  } else {
                    toast.error(
                      t(
                        'Synchro impossible : reconnecte-toi au réseau avant de te déconnecter, sinon tes dernières modifs seraient perdues.',
                        'Sync failed: get back online before signing out, or your latest changes would be lost.',
                      ),
                    )
                  }
                })
              }}
              className={cn(
                'flex h-11 items-center justify-center gap-2 rounded-full border text-[13px] font-medium transition-colors',
                confirmLogout
                  ? 'border-red-400/50 bg-red-500/15 text-red-300'
                  : 'border-white/[0.1] text-zinc-300',
              )}
            >
              <LogOut className="h-3.5 w-3.5" />
              {confirmLogout ? t('Confirmer ?', 'Confirm?') : t('Se déconnecter', 'Sign out')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="flex h-11 w-full items-center justify-center rounded-full bg-white text-[13px] font-semibold text-black active:scale-95"
          >
            {t('Se connecter', 'Sign in')}
          </button>
        )}
        {authUsername && dataMode === 'real' && <AccountSection />}
      </BentoBox>

      <AuthDrawer
        open={authOpen}
        onOpenChange={setAuthOpen}
        replacesDemo={dataMode === 'demo'}
      />

      {sections.map((group, idx) => (
        <BentoBox
          key={idx}
          span={2}
          className="divide-y divide-white/[0.06] p-0"
        >
          {group.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors active:bg-white/[0.03]"
            >
              <div className="flex items-center gap-3">
                <item.icon className="h-[18px] w-[18px] text-zinc-400" />
                <span className="text-[14px] font-medium text-white">
                  {item.label}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {item.meta && (
                  <span className="text-xs text-zinc-500">{item.meta}</span>
                )}
                <ChevronRight className="h-4 w-4 text-zinc-600" />
              </div>
            </button>
          ))}
        </BentoBox>
      ))}

      <div className="space-y-2 pt-2">
        <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
          {t('Données', 'Data')}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              if (pendingAction !== 'demo') {
                setPendingAction('demo')
                return
              }
              setPendingAction(null)
              loadDemoData()
              toast.success(t('Données de démo chargées', 'Demo data loaded'))
            }}
            className={cn(
              'flex items-center justify-center gap-2 rounded-2xl border py-3 text-xs font-medium transition-colors',
              pendingAction === 'demo'
                ? 'border-amber-400/40 bg-amber-400/10 text-amber-300'
                : 'border-white/[0.06] bg-black/40 text-zinc-500',
            )}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {pendingAction === 'demo'
              ? t('Confirmer ?', 'Confirm?')
              : t('Charger la démo', 'Load demo')}
          </button>
          <button
            type="button"
            onClick={() => {
              if (pendingAction !== 'erase') {
                setPendingAction('erase')
                return
              }
              setPendingAction(null)
              eraseAllData()
            }}
            className={cn(
              'flex items-center justify-center gap-2 rounded-2xl border py-3 text-xs font-medium transition-colors',
              pendingAction === 'erase'
                ? 'border-red-400/50 bg-red-500/15 text-red-300'
                : 'border-white/[0.06] bg-black/40 text-zinc-500',
            )}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {pendingAction === 'erase'
              ? t('Tout effacer ?', 'Erase all?')
              : t('Tout effacer', 'Erase all')}
          </button>
        </div>
        {pendingAction && (
          <p className="px-1 text-center text-[11px] text-zinc-500">
            {pendingAction === 'erase'
              ? t(
                  'Séances, modèles et réglages seront supprimés. Exporte d’abord tes données si besoin (Paramètres).',
                  'Workouts, templates and settings will be deleted. Export your data first if needed (Settings).',
                )
              : t(
                  'Tes séances actuelles seront remplacées par la démo.',
                  'Your current workouts will be replaced by the demo.',
                )}
          </p>
        )}
      </div>
    </div>
  )
}
