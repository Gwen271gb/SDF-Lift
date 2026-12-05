import { useEffect, useState } from 'react'
import {
  Sparkles,
  BookOpen,
  Calculator,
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
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { ListRow } from '@/components/ui/ListRow'
import { SectionTitle } from '@/components/ui/SectionTitle'
import { MaterialShape } from '@/components/ui/MaterialShape'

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
        <h1 className="text-display-small-emphasized text-on-surface">
          {t('Mon profil', 'My Profile')}
        </h1>
        <IconButton
          icon={Settings}
          size="lg"
          variant="tonal"
          square
          label={t('Paramètres globaux', 'Global settings')}
          onClick={() => setSubView('settings')}
        />
      </header>

      {/* Identity hero: big shaped avatar, editable name, key figures */}
      <section className="space-y-[3px]">
        <div className="flex items-center gap-4 rounded-t-[32px] rounded-b-[6px] bg-surface-container p-5">
          <MaterialShape
            shape="sunny"
            fill="fill-primary"
            rotate={12}
            className="h-20 w-20 text-display-small-emphasized text-on-primary"
          >
            {initial}
          </MaterialShape>
          <div className="min-w-0 flex-1">
            <input
              type="text"
              value={settings.displayName ?? ''}
              onChange={(e) => updateSettings({ displayName: e.target.value.slice(0, 24) })}
              placeholder={t('Ton prénom', 'Your name')}
              aria-label={t('Prénom', 'Name')}
              className="w-full bg-transparent text-headline-medium-emphasized text-on-surface outline-none placeholder:text-on-surface-variant/60"
            />
            <p className="text-body-medium text-on-surface-variant">
              {t('Touche ton prénom pour le modifier', 'Tap your name to edit it')}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-[3px]">
          <button
            type="button"
            onClick={onOpenLogbook}
            className="state-layer flex flex-col items-start gap-1 rounded-tl-[6px] rounded-tr-[6px] rounded-br-[6px] rounded-bl-[32px] bg-surface-container px-5 py-4 text-left"
          >
            <span className="flex items-center gap-1.5 text-label-large text-on-surface-variant">
              <BookOpen className="h-4 w-4" />
              {t('Séances', 'Workouts')}
            </span>
            <span className="text-headline-medium-emphasized text-on-surface tabular-nums">{logs.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setBodyweightOpen(true)}
            className="state-layer flex flex-col items-start gap-1 rounded-tl-[6px] rounded-tr-[6px] rounded-bl-[6px] rounded-br-[32px] bg-primary-container px-5 py-4 text-left text-on-primary-container"
          >
            <span className="flex items-center gap-1.5 text-label-large opacity-80">
              <Scale className="h-4 w-4" />
              {t('Poids de corps', 'Bodyweight')}
            </span>
            <span className="text-headline-medium-emphasized tabular-nums">{bodyweightKg} kg</span>
          </button>
        </div>
      </section>

      {dataMode === 'demo' && (
        <section className="relative overflow-hidden rounded-[32px] bg-tertiary-container p-5 text-on-tertiary-container">
          <MaterialShape
            shape="softBurst"
            spin
            fill="fill-on-tertiary-container/10"
            className="pointer-events-none absolute -top-8 -right-8 h-32 w-32"
          />
          <p className="relative text-title-large-emphasized">
            {t('Tu explores la démo', 'You are exploring the demo')}
          </p>
          <p className="relative mt-1 text-body-medium opacity-90">
            {t(
              'Prêt ? Démarre ton vrai compte (vierge ou import StrengthLog).',
              'Ready? Start your real account (blank or StrengthLog import).',
            )}
          </p>
          <Button
            size="md"
            icon={Sparkles}
            className="relative mt-4 bg-on-tertiary-container text-tertiary-container"
            onClick={() => {
              if (pendingAction !== 'erase') {
                setPendingAction('erase')
                return
              }
              setPendingAction(null)
              eraseAllData()
            }}
          >
            {pendingAction === 'erase' ? t('Confirmer', 'Confirm') : t('Commencer', 'Start')}
          </Button>
        </section>
      )}

      <BodyweightDrawer open={bodyweightOpen} onOpenChange={setBodyweightOpen} />

      <BentoBox span={2} className="space-y-4 rounded-[32px] p-5">
        <div className="flex items-center gap-3.5">
          <MaterialShape
            shape="clover4"
            fill="fill-secondary-container"
            className="h-12 w-12 text-on-secondary-container"
          >
            {authUsername ? <Cloud className="h-5 w-5" /> : <CloudOff className="h-5 w-5" />}
          </MaterialShape>
          <div className="min-w-0 flex-1">
            <p className="text-title-large-emphasized text-on-surface">
              {t('Compte & synchro', 'Account & sync')}
            </p>
            {authUsername ? (
              <p
                className="flex items-center gap-1.5 truncate text-body-small text-outline"
                data-testid="sync-status"
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 shrink-0 rounded-full',
                    syncStatus === 'idle' && 'bg-success',
                    syncStatus === 'syncing' && 'animate-pulse bg-sky-400',
                    syncStatus === 'offline' && 'bg-warning',
                    (syncStatus === 'error' || syncStatus === 'off') && 'bg-error',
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
              <p className="text-body-small text-outline">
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
            <Button
              size="sm"
              className="flex"
              onClick={() => syncNow()}
              disabled={syncStatus === 'syncing' || dataMode !== 'real'}
            >
              <RefreshCw className={cn('h-3.5 w-3.5', syncStatus === 'syncing' && 'animate-spin')} />
              {t('Synchroniser', 'Sync now')}
            </Button>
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
                'flex h-11 items-center justify-center gap-2 rounded-full border text-body-medium font-medium transition-colors',
                confirmLogout
                  ? 'border-error/50 bg-error/15 text-error'
                  : 'border-outline-variant text-on-surface-variant',
              )}
            >
              <LogOut className="h-3.5 w-3.5" />
              {confirmLogout ? t('Confirmer ?', 'Confirm?') : t('Se déconnecter', 'Sign out')}
            </button>
          </div>
        ) : (
          <Button
            size="sm"
            fullWidth
            onClick={() => setAuthOpen(true)}
          >
            {t('Se connecter', 'Sign in')}
          </Button>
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
          className="divide-y divide-outline-variant/50 p-0"
        >
          {group.map((item) => (
            <ListRow
              key={item.id}
              icon={item.icon}
              label={item.label}
              value={item.meta}
              onClick={item.onClick}
            />
          ))}
        </BentoBox>
      ))}

      <div className="space-y-2 pt-2">
        <SectionTitle variant="overline">
          {t('Données', 'Data')}
        </SectionTitle>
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
              'flex items-center justify-center gap-2 rounded-2xl border py-3 text-body-small font-medium transition-colors',
              pendingAction === 'demo'
                ? 'border-warning/40 bg-warning/10 text-warning'
                : 'border-outline-variant/50 bg-surface-container-lowest/40 text-outline',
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
              'flex items-center justify-center gap-2 rounded-2xl border py-3 text-body-small font-medium transition-colors',
              pendingAction === 'erase'
                ? 'border-error/50 bg-error/15 text-error'
                : 'border-outline-variant/50 bg-surface-container-lowest/40 text-outline',
            )}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {pendingAction === 'erase'
              ? t('Tout effacer ?', 'Erase all?')
              : t('Tout effacer', 'Erase all')}
          </button>
        </div>
        {pendingAction && (
          <p className="px-1 text-center text-label-small text-outline">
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
