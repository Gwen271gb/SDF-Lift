import { useI18n } from '@/lib/i18n'
import { Plus } from 'lucide-react'
import { motion } from 'motion/react'
import { ActiveWorkoutBar } from '@/components/workout/ActiveWorkoutBar'
import { NAV_TABS, type AppTabId } from '@/config/navigation'
import { cn } from '@/lib/utils'
import { radius, springs } from '@/theme'
import { FabBaseline } from '@/theme/m3/tokens.generated'

interface FloatingNavBarProps {
  activeTab: AppTabId
  onTabChange: (tab: AppTabId) => void
  onOpenLauncher: () => void
  onOpenTimerSettings?: () => void
}

export function FloatingNavBar({
  activeTab,
  onTabChange,
  onOpenLauncher,
  onOpenTimerSettings,
}: FloatingNavBarProps) {
  const { t, isEn } = useI18n()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md bg-gradient-to-t from-surface via-surface/95 to-transparent px-4 pt-7 pb-safe">
      <div className="pointer-events-auto flex flex-col gap-2 pb-1">
        <ActiveWorkoutBar onOpenTimerSettings={onOpenTimerSettings} />

        <div className="flex items-center gap-2.5">
          {/* Pilule flottante 4 onglets (UX StrengthLog × UI Bento monochrome) */}
          <nav
            aria-label={t('Navigation principale', 'Main navigation')}
            className="grid h-16 flex-1 grid-cols-4 items-center rounded-full bg-surface-container px-2 shadow-[0_3px_6px_rgb(0_0_0/0.3)]"
          >
            {NAV_TABS.map(({ id, label: labelFr, labelEn, icon: Icon }) => {
              const label = isEn ? labelEn : labelFr
              const isActive = activeTab === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  aria-label={label}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'relative flex h-12 items-center justify-center rounded-full transition-colors duration-m3-short-4',
                    isActive
                      ? 'text-on-secondary-container'
                      : 'text-on-surface-variant',
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="floating-nav-pill"
                      transition={springs.defaultSpatial}
                      className="absolute inset-x-1.5 inset-y-1 rounded-full bg-secondary-container"
                    />
                  )}
                  <Icon
                    className="relative z-10 h-6 w-6"
                    strokeWidth={isActive ? 2.25 : 1.75}
                  />
                </button>
              )
            })}
          </nav>

          {/* Bouton + flottant sombre vitré façon StrengthLog */}
          <motion.button
            type="button"
            onClick={onOpenLauncher}
            initial={false}
            style={{ borderRadius: radius(FabBaseline.ContainerShape) }}
            whileTap={{ borderRadius: radius('corner-extra-large'), scale: 0.96 }}
            transition={springs.fastSpatial}
            aria-label={t('Lancer une séance', 'Start a workout')}
            className="state-layer flex h-16 w-16 shrink-0 items-center justify-center bg-primary-container text-on-primary-container shadow-[0_3px_6px_rgb(0_0_0/0.3)]"
          >
            <Plus className="h-6 w-6" strokeWidth={2.4} />
          </motion.button>
        </div>
      </div>
    </div>
  )
}
