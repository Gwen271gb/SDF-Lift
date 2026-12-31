import { BackPriority, useBackHandler } from '@/lib/backStack'
import {
  lazy,
  startTransition,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from 'react'
import { Toaster, toast } from 'sonner'
import { installUpdateNow, useAutoUpdateCheck, useInstallHold } from '@/lib/appUpdate'
import { FloatingNavBar } from '@/components/layout/FloatingNavBar'
import { PhonePreviewShell } from '@/components/layout/PhonePreviewShell'
import type { AppTabId } from '@/config/navigation'
import { HomeView } from '@/features/home/HomeView'
import type { ProfileSubView } from '@/features/profile/ProfileView'
import type { SettingsSubPage } from '@/features/profile/SettingsView'
import { OnboardingView } from '@/features/onboarding/OnboardingView'
import { ActiveWorkoutView } from '@/features/workout-launcher/ActiveWorkoutView'
import { WorkoutBuilderDrawer } from '@/features/workout-launcher/WorkoutBuilderDrawer'
import { WorkoutLauncherDrawer } from '@/features/workout-launcher/WorkoutLauncherDrawer'
import { useI18n } from '@/lib/i18n'
import { markPageMotion, requestPageMotion, usePageMotionHost } from '@/lib/pageMotion'
import { cn } from '@/lib/utils'
import { applyTheme } from '@/theme'
import { AppDataProvider, useAppData } from '@/store/AppDataContext'
import type { LoggedWorkout, WorkoutTemplate } from '@/types/workout'
import { themeColor } from '@/theme/cssColor'

// Secondary tabs are code-split to keep the initial mobile bundle small.
// Home + active workout stay eager: they must open instantly in the gym.
// All chunks are precached by the service worker, so this works offline too.
// They are also loaded in the background right after startup: opening a tab
// for the first time must not show an empty screen while its code loads.
function lazyWithPreload<P extends object>(load: () => Promise<ComponentType<P>>) {
  let loaded: Promise<ComponentType<P>> | null = null
  const preload = () => (loaded ??= load())
  return Object.assign(lazy(() => preload().then((c) => ({ default: c }))), { preload })
}

const StatsView = lazyWithPreload(() =>
  import('@/features/stats/StatsView').then((m) => m.StatsView),
)
const ProgramsView = lazyWithPreload(() =>
  import('@/features/programs/ProgramsView').then((m) => m.ProgramsView),
)
const ProfileView = lazyWithPreload(() =>
  import('@/features/profile/ProfileView').then((m) => m.ProfileView),
)
const TrainingLogView = lazyWithPreload(() =>
  import('@/features/logbook/TrainingLogView').then((m) => m.TrainingLogView),
)

function usePreloadViews() {
  useEffect(() => {
    const run = () => {
      for (const view of [StatsView, ProgramsView, ProfileView, TrainingLogView]) {
        void view.preload()
      }
    }
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 1500 })
      return () => window.cancelIdleCallback(id)
    }
    const id = window.setTimeout(run, 300)
    return () => window.clearTimeout(id)
  }, [])
}

function ViewFallback() {
  return <div className="min-h-[60vh]" aria-busy="true" />
}

function AppShell() {
  const {
    activeSession,
    activeSessionOpen,
    setActiveSessionOpen,
    startActiveSession,
  } = useAppData()
  const { lang } = useI18n()
  usePreloadViews()
  const mainRef = useRef<HTMLElement>(null)
  usePageMotionHost(mainRef)

  // Android app: new versions download by themselves and install when the app
  // is left (never during a workout); one snackbar per version.
  useInstallHold(Boolean(activeSession))
  useAutoUpdateCheck({
    onNewVersion: (release, autoInstalling) => {
      const en = lang === 'en'
      toast(
        autoInstalling
          ? en
            ? `Motion ${release.version} is ready: it will install when you leave the app`
            : `Motion ${release.version} est prête : elle s’installera quand tu quitteras l’app`
          : en
            ? `Motion ${release.version} is available`
            : `Motion ${release.version} est disponible`,
        {
          duration: 10000,
          action: {
            label: autoInstalling ? (en ? 'Now' : 'Maintenant') : en ? 'Update' : 'Mettre à jour',
            onClick: () => void installUpdateNow(release),
          },
        },
      )
    },
    onUpdated: (version) =>
      toast.success(lang === 'en' ? `Motion updated to ${version}` : `Motion mise à jour en ${version}`),
  })

  const [activeTab, setActiveTab] = useState<AppTabId>('home')
  const [profileSubView, setProfileSubView] = useState<ProfileSubView>('root')
  const [settingsSubPage, setSettingsSubPage] =
    useState<SettingsSubPage>('root')
  const [profileKey, setProfileKey] = useState(0)

  const [logbookOpen, setLogbookOpen] = useState(false)
  const [logbookSelectedId, setLogbookSelectedId] = useState<string | null>(
    null,
  )

  const [launcherOpen, setLauncherOpen] = useState(false)
  const [builderOpen, setBuilderOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] =
    useState<WorkoutTemplate | null>(null)

  const handleTabChange = (tab: AppTabId) => {
    markPageMotion('tab')
    // A transition keeps the current tab on screen until the next one is ready
    // instead of falling back to an empty page.
    startTransition(() => {
      setActiveSessionOpen(false)
      setLogbookOpen(false)
      setLogbookSelectedId(null)
      if (tab === 'profile') {
        setProfileSubView('root')
        setSettingsSubPage('root')
        setProfileKey((k) => k + 1)
      }
      setActiveTab(tab)
    })
  }

  const startFromTemplate = (template: WorkoutTemplate) => {
    setLogbookOpen(false)
    startActiveSession({ template })
  }

  const startFromLog = (log: LoggedWorkout) => {
    setLogbookOpen(false)
    startActiveSession({ fromLog: log })
  }

  const startFreeWorkout = () => {
    setLogbookOpen(false)
    startActiveSession({
      title: lang === 'en' ? 'New free workout' : 'Nouvelle séance libre',
      colorId: 'indigo',
    })
  }

  const openCreateTemplate = () => {
    setEditingTemplate(null)
    setBuilderOpen(true)
  }

  const openEditTemplate = (tpl: WorkoutTemplate) => {
    setEditingTemplate(tpl)
    setBuilderOpen(true)
  }

  const openLogDetail = (workout: LoggedWorkout) => {
    setActiveSessionOpen(false)
    setLogbookSelectedId(workout.id)
    setLogbookOpen(true)
  }

  const openGlobalSettings = (initialSubPage: SettingsSubPage = 'root') => {
    setActiveSessionOpen(false)
    setLogbookOpen(false)
    setProfileSubView('settings')
    setSettingsSubPage(initialSubPage)
    setProfileKey((k) => k + 1)
    setActiveTab('profile')
  }

  // System back: minimize the active workout, then leave a non-home tab.
  useBackHandler(Boolean(activeSession && activeSessionOpen), () => setActiveSessionOpen(false), BackPriority.workout)
  useBackHandler(activeTab !== 'home', () => handleTabChange('home'), BackPriority.tab)

  const pageKey = `${activeTab}-${logbookOpen}-${logbookSelectedId ?? ''}-${Boolean(activeSession && activeSessionOpen)}-${profileSubView}`
  // Top-level page changes (tab, logbook, workout, profile page) animate too.
  const firstPage = useRef(true)
  useLayoutEffect(() => {
    if (firstPage.current) {
      firstPage.current = false
      return
    }
    requestPageMotion('forward')
  }, [pageKey])

  const isHomeHero =
    activeTab === 'home' && !logbookOpen && !(activeSession && activeSessionOpen)

  // Same element while only a drawer opens or closes: the page behind it (charts, lists) is not
  // rendered again. Data changes still reach it through the context, and the handlers only use
  // state setters and startActiveSession.
  const workoutShown = Boolean(activeSession && activeSessionOpen)
  const page = useMemo(
    () => (
      <Suspense fallback={<ViewFallback />}>
      {workoutShown ? (
        <ActiveWorkoutView onOpenGlobalSettings={openGlobalSettings} />
      ) : logbookOpen ? (
        <TrainingLogView
          initialSelectedWorkoutId={logbookSelectedId}
          onSelectedWorkoutChange={setLogbookSelectedId}
          onBack={() => {
            setLogbookOpen(false)
            setLogbookSelectedId(null)
          }}
          onTrainAgain={startFromLog}
        />
      ) : (
        <>
          {activeTab === 'home' && (
            <HomeView
              onOpenLogbook={() => {
                setLogbookOpen(true)
                setLogbookSelectedId(null)
              }}
              onSelectLoggedWorkout={openLogDetail}
              onTrainAgain={startFromLog}
              onStartWorkout={() => setLauncherOpen(true)}
            />
          )}

          {activeTab === 'stats' && <StatsView />}

          {activeTab === 'programs' && (
            <ProgramsView
              onStartTemplate={startFromTemplate}
              onCreateTemplate={openCreateTemplate}
              onEditTemplate={openEditTemplate}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              key={`${profileSubView}-${settingsSubPage}-${profileKey}`}
              initialSubView={profileSubView}
              initialSettingsSubPage={settingsSubPage}
              onOpenLogbook={() => {
                setLogbookSelectedId(null)
                setLogbookOpen(true)
              }}
              onOpenPrograms={() => handleTabChange('programs')}
            />
          )}
        </>
      )}
      </Suspense>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      workoutShown, logbookOpen, logbookSelectedId, activeTab, profileSubView, settingsSubPage, profileKey,
      startActiveSession, setActiveSessionOpen, lang,
    ],
  )

  return (
    <PhonePreviewShell
      statusBarTone={isHomeHero ? 'home-hero' : 'default'}
      fixedOverlay={
        <>
          {/* Pendant une séance, le chrono / bandeau occupe le bas : on remonte les toasts */}
          {renderToaster(activeSession ? 160 : 96)}

          <WorkoutLauncherDrawer
            open={launcherOpen}
            onOpenChange={setLauncherOpen}
            onStartTemplate={startFromTemplate}
            onStartFromLog={startFromLog}
            onStartFreeWorkout={startFreeWorkout}
            onCreateTemplate={openCreateTemplate}
            onBrowsePrograms={() => handleTabChange('programs')}
          />

          <WorkoutBuilderDrawer
            open={builderOpen}
            onOpenChange={setBuilderOpen}
            editingTemplate={editingTemplate}
            onCreatedAndStart={startFromTemplate}
          />

          <FloatingNavBar
            activeTab={activeTab}
            onTabChange={handleTabChange}
            onOpenLauncher={() => setLauncherOpen(true)}
            onOpenTimerSettings={() => openGlobalSettings('timer')}
          />
        </>
      }
    >
      <main
        ref={mainRef}
        className={cn(
          'mx-auto min-h-full max-w-md px-4',
          !isHomeHero && !(activeSession && activeSessionOpen) && 'pt-safe',
          activeSession ? 'pb-48' : 'pb-32',
        )}
      >
        {page}
      </main>
    </PhonePreviewShell>
  )
}

function renderToaster(bottomPx: number) {
  const offset = { bottom: `calc(env(safe-area-inset-bottom) + ${bottomPx}px)` }
  return (
  <Toaster
    // En bas, au-dessus de la barre flottante : en haut, les toasts
    // masquaient les boutons d'en-tête (retour, supprimer…) pendant 4 s.
    position="bottom-center"
    offset={offset}
    mobileOffset={offset}
    theme="light"
    duration={3000}
    toastOptions={{
      style: {
        // M3 snackbar colors
        background: themeColor('inverse-surface'),
        border: 'none',
        color: themeColor('inverse-on-surface'),
      },
      // M3 snackbar action: text button in inverse primary
      actionButtonStyle: {
        background: 'transparent',
        color: themeColor('inverse-primary'),
        fontWeight: 500,
      },
    }}
  />
  )
}

/** Premier lancement (ou après "Tout effacer") : onboarding à la place de l'app. */
function AppGate() {
  const { dataMode, settings } = useAppData()
  const { themeSeedColor, themePaletteStyle, dataColorMode, dataColorSeed, dataColorContrast } = settings

  // Before paint, so changing the palette never flashes the previous one.
  useLayoutEffect(() => {
    void applyTheme({ seed: themeSeedColor, style: themePaletteStyle, dataColorMode, dataColorSeed, dataColorContrast })
  }, [themeSeedColor, themePaletteStyle, dataColorMode, dataColorSeed, dataColorContrast])
  if (dataMode === null) {
    return (
      <PhonePreviewShell statusBarTone="default" fixedOverlay={renderToaster(96)}>
        <OnboardingView />
      </PhonePreviewShell>
    )
  }
  return <AppShell />
}

export function App() {
  return (
    <AppDataProvider>
      <AppGate />
    </AppDataProvider>
  )
}

export default App
