import { useI18n } from '@/lib/i18n'
import { Plus } from 'lucide-react'
import { motion } from 'motion/react'
import { ActiveWorkoutBar } from '@/components/workout/ActiveWorkoutBar'
import { NAV_TABS, type AppTabId } from '@/config/navigation'
import { cn } from '@/lib/utils'
import { radius, springs } from '@/theme'
import { FabMedium } from '@/theme/m3/tokens.generated'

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

        <div className="flex items-center gap-3">
          {/* Icon-only M3 Expressive navigation bar: a wide pill indicator slides
              (spring) to the active destination; labels stay for screen readers. */}
          <nav
            aria-label={t('Navigation principale', 'Main navigation')}
            className="flex h-[72px] flex-1 items-center rounded-full bg-surface-container-high px-1.5 shadow-[0_4px_12px_rgb(0_0_0/0.35)]"
          >
            {NAV_TABS.map(({ id, label: labelFr, labelEn, icon: Icon }) => {
              const label = isEn ? labelEn : labelFr
              const isActive = activeTab === id
              return (
                <motion.button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  aria-label={label}
                  title={label}
                  aria-current={isActive ? 'page' : undefined}
                  data-haptic="select"
                  whileTap={{ scale: 0.9 }}
                  transition={springs.fastSpatial}
                  className={cn(
                    'relative flex h-14 flex-1 items-center justify-center',
                    isActive ? 'text-on-primary' : 'text-on-surface-variant',
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="floating-nav-pill"
                      transition={springs.defaultSpatial}
                      className="absolute inset-x-1 inset-y-0 rounded-full bg-primary"
                    />
                  )}
                  <Icon
                    className="relative z-10 h-6 w-6 shrink-0"
                    strokeWidth={isActive ? 2.4 : 1.9}
                  />
                </motion.button>
              )
            })}
          </nav>

          {/* Big circular FAB (M3 Expressive FAB Medium, 72dp) */}
          <motion.button
            type="button"
            onClick={onOpenLauncher}
            data-haptic="confirm"
            initial={false}
            style={{ borderRadius: 36 }}
            whileTap={{ borderRadius: radius(FabMedium.ContainerShape), scale: 0.96 }}
            transition={springs.fastSpatial}
            aria-label={t('Lancer une séance', 'Start a workout')}
            className="state-layer flex h-[72px] w-[72px] shrink-0 items-center justify-center bg-tertiary-container text-on-tertiary-container shadow-[0_4px_12px_rgb(0_0_0/0.35)]"
          >
            <Plus className="h-8 w-8" strokeWidth={2.4} />
          </motion.button>
        </div>
      </div>
    </div>
  )
}
