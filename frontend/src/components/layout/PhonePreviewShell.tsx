import { useI18n } from '@/lib/i18n'
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { Maximize2, Smartphone } from 'lucide-react'
import { PhonePortalContext } from '@/components/layout/AppDrawerPortal'
import { cn } from '@/lib/utils'

type PcPreviewMode = 'phone' | 'full'
type PcPhonePreset = 'compact' | 'max'

interface PcPreviewPrefs {
  mode: PcPreviewMode
  preset: PcPhonePreset
}

const PREFS_STORAGE_KEY = 'sdf_lift_pc_preview_v1'

function readPreviewPrefs(): PcPreviewPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PcPreviewPrefs>
      return {
        mode: parsed.mode === 'full' ? 'full' : 'phone',
        preset: parsed.preset === 'max' ? 'max' : 'compact',
      }
    }
  } catch {
    // Ignore storage failures
  }
  return { mode: 'phone', preset: 'compact' }
}

function subscribeDesktopViewport(callback: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const mq = window.matchMedia('(min-width: 640px)')
  mq.addEventListener('change', callback)
  return () => mq.removeEventListener('change', callback)
}

function getIsDesktopViewport(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(min-width: 640px)').matches
}

function formatStatusTime(now: Date): string {
  return now.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function PhoneStatusBar({ tone = 'default' }: { tone?: 'default' | 'home-hero' }) {
  const [clock, setClock] = useState(() => formatStatusTime(new Date()))

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(formatStatusTime(new Date()))
    }, 30_000)
    return () => window.clearInterval(id)
  }, [])

  return (
    <div
      data-phone-status-bar="true"
      aria-hidden="true"
      className={cn(
        'z-20 flex h-11 shrink-0 select-none items-center justify-between px-7 pt-1 text-body-medium font-semibold tracking-tight text-on-surface transition-colors duration-200',
        tone === 'home-hero' ? 'bg-surface-container-low' : 'bg-surface-container-lowest/95',
      )}
    >
      <span className="w-12 tabular-nums">{clock}</span>

      {/* Dynamic Island */}
      <div className="flex h-[24px] w-[96px] items-center justify-end rounded-full bg-surface-container-lowest pr-2.5 ring-1 ring-outline-variant/50">
        <span className="h-2.5 w-2.5 rounded-full bg-surface-container-low ring-1 ring-outline-variant/50" />
      </div>

      {/* Signal, Wi-Fi & Batterie */}
      <div className="flex w-12 items-center justify-end gap-1.5 text-on-surface/90">
        <svg className="h-3 w-4" viewBox="0 0 18 12" fill="currentColor">
          <rect x="1" y="8" width="2.6" height="4" rx="0.8" />
          <rect x="5" y="5.5" width="2.6" height="6.5" rx="0.8" />
          <rect x="9" y="3" width="2.6" height="9" rx="0.8" />
          <rect x="13" y="0.5" width="2.6" height="11.5" rx="0.8" />
        </svg>
        <svg className="h-3.5 w-3.5" viewBox="0 0 16 12" fill="currentColor">
          <path d="M8 9.6a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8Zm-3.6-2a5.2 5.2 0 0 1 7.2 0 .75.75 0 0 1-1.06 1.06 3.7 3.7 0 0 0-5.08 0A.75.75 0 1 1 4.4 7.6Zm-2.5-2.6a8.8 8.8 0 0 1 12.2 0 .75.75 0 0 1-1.06 1.06 7.3 7.3 0 0 0-10.08 0A.75.75 0 0 1 1.9 5Z" />
        </svg>
        <div className="flex items-center">
          <div className="flex h-[11px] w-[20px] items-center rounded-[3.5px] border border-outline p-[1.5px]">
            <div className="h-full w-full rounded-[1.5px] bg-primary" />
          </div>
          <div className="ml-[1px] h-[4px] w-[1.5px] rounded-r bg-on-surface/45" />
        </div>
      </div>
    </div>
  )
}

interface PhonePreviewShellProps {
  children: ReactNode
  fixedOverlay?: ReactNode
  scrollResetKey?: string
  statusBarTone?: 'default' | 'home-hero'
}

export function PhonePreviewShell({
  children,
  fixedOverlay,
  scrollResetKey,
  statusBarTone = 'default',
}: PhonePreviewShellProps) {
  const { t } = useI18n()
  const isDesktop = useSyncExternalStore(
    subscribeDesktopViewport,
    getIsDesktopViewport,
    () => false,
  )
  const [prefs, setPrefs] = useState<PcPreviewPrefs>(readPreviewPrefs)
  const [portalEl, setPortalEl] = useState<HTMLDivElement | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const updatePrefs = (patch: Partial<PcPreviewPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch }
      try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Ignore storage failures
      }
      return next
    })
  }

  const isFramed = isDesktop && prefs.mode === 'phone'

  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    )
    if (meta) {
      meta.content = statusBarTone === 'home-hero' ? '#131317' : '#000000'
    }
  }, [statusBarTone])

  useEffect(() => {
    if (scrollResetKey === undefined) return
    if (isFramed && scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0 })
    }
  }, [scrollResetKey, isFramed])

  if (!isFramed) {
    return (
      <PhonePortalContext.Provider value={null}>
        <div className="min-h-dvh bg-surface-container-lowest text-on-surface">
          {isDesktop && (
            <button
              type="button"
              onClick={() => updatePrefs({ mode: 'phone' })}
              className="fixed top-4 right-4 z-50 hidden items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container/90 px-3 py-1.5 text-body-small font-medium text-on-surface shadow-lg backdrop-blur-md transition-colors hover:border-outline hover:text-on-surface sm:inline-flex"
            >
              <Smartphone className="h-3.5 w-3.5" />
              {t('Vue téléphone', 'Phone view')}
            </button>
          )}
          {children}
          {fixedOverlay}
        </div>
      </PhonePortalContext.Provider>
    )
  }

  return (
    <PhonePortalContext.Provider value={portalEl}>
      <div className="relative flex min-h-dvh w-full items-center justify-center bg-surface-container-lowest bg-[radial-gradient(ellipse_at_top,_rgba(255,255,255,0.065),_transparent_58%)] p-3 sm:p-5">
        {/* Contrôles discrets pour PC (taille & plein écran) */}
        <div className="fixed top-4 right-4 z-50 hidden items-center gap-1 rounded-full border border-outline-variant bg-surface-container-low/90 p-1 text-label-small font-medium text-on-surface-variant shadow-xl backdrop-blur-md sm:flex">
          <button
            type="button"
            onClick={() => updatePrefs({ preset: 'compact' })}
            className={cn(
              'rounded-full px-2.5 py-1 transition-colors',
              prefs.preset === 'compact'
                ? 'bg-primary text-on-primary font-semibold'
                : 'hover:text-on-surface',
            )}
          >
            393 px
          </button>
          <button
            type="button"
            onClick={() => updatePrefs({ preset: 'max' })}
            className={cn(
              'rounded-full px-2.5 py-1 transition-colors',
              prefs.preset === 'max'
                ? 'bg-primary text-on-primary font-semibold'
                : 'hover:text-on-surface',
            )}
          >
            430 px
          </button>
          <span className="mx-0.5 h-3.5 w-px bg-on-surface/10" />
          <button
            type="button"
            onClick={() => updatePrefs({ mode: 'full' })}
            aria-label={t('Passer en mode plein écran', 'Switch to full screen')}
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-on-surface-variant transition-colors hover:bg-on-surface/[0.08] hover:text-on-surface"
          >
            <Maximize2 className="h-3 w-3" />
            <span className="hidden md:inline">{t('Plein écran', 'Full screen')}</span>
          </button>
        </div>

        {/* Châssis matériel smartphone */}
        <div className="relative flex items-center justify-center">
          {/* Boutons latéraux gauche (silence + volume) et droite (alimentation) */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-[3px] top-[108px] h-6 w-[3px] rounded-l-sm bg-surface-container-highest/90"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-[3px] top-[148px] h-11 w-[3px] rounded-l-sm bg-surface-container-highest/90"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -left-[3px] top-[200px] h-11 w-[3px] rounded-l-sm bg-surface-container-highest/90"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-[3px] top-[166px] h-16 w-[3px] rounded-r-sm bg-surface-container-highest/90"
          />

          <div className="rounded-[54px] bg-gradient-to-b from-surface-container-highest via-surface-container-high to-surface-container-highest p-[3px] shadow-[0_32px_90px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.07)]">
            <div className="rounded-[51px] bg-surface-container-lowest p-[9px]">
              {/* Écran OLED (conteneur CSS de référence pour les overlays fixed) */}
              <div
                data-phone-frame="true"
                className={cn(
                  'relative flex flex-col overflow-hidden rounded-[42px] bg-surface-container-lowest text-on-surface ring-1 ring-outline-variant/50 [transform:translateZ(0)]',
                  prefs.preset === 'compact'
                    ? 'h-[min(852px,calc(100dvh-2.75rem))] w-[393px]'
                    : 'h-[min(900px,calc(100dvh-2.75rem))] w-[430px]',
                )}
              >
                <PhoneStatusBar tone={statusBarTone} />

                <div
                  ref={scrollRef}
                  data-phone-scroll="true"
                  className="no-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden"
                >
                  {children}
                </div>

                {fixedOverlay}
                <div ref={setPortalEl} />

                {/* Barre Home Indicator iOS */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-1.5 z-[80] flex justify-center"
                >
                  <div className="h-[4.5px] w-[124px] rounded-full bg-on-surface/30" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PhonePortalContext.Provider>
  )
}
