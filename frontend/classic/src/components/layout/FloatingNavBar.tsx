import { useI18n } from '@/lib/i18n'
import { Plus } from 'lucide-react'
import { motion } from 'motion/react'
import { ActiveWorkoutBar } from '@/components/workout/ActiveWorkoutBar'
import { SetKeypad } from '@/components/workout/SetKeypad'
import { useNavHiddenWhileTyping } from '../../../../src/lib/setKeypad'
import { NAV_TABS, type AppTabId } from '@/config/navigation'
import { cn } from '@/lib/utils'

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
  // While a set is typed on the in-app keypad, the keypad takes the navigation's place.
  const navHidden = useNavHiddenWhileTyping()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md bg-gradient-to-t from-black via-black/95 to-transparent px-4 pt-7 pb-safe">
      <div className="pointer-events-auto flex flex-col gap-2 pb-1">
        <SetKeypad onExitComplete={navHidden.reveal} />
        <ActiveWorkoutBar onOpenTimerSettings={onOpenTimerSettings} />

        <motion.div
          initial={false}
          animate={navHidden.hidden ? { opacity: 0, y: 16 } : { opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 700, damping: 40 }}
          className={cn('flex items-center gap-2.5', navHidden.hidden && 'hidden')}
        >
          {/* Pilule flottante 4 onglets (UX StrengthLog × UI Bento monochrome) */}
          <nav
            aria-label={t('Navigation principale', 'Main navigation')}
            className="bento-glass grid flex-1 grid-cols-4 items-center rounded-full p-1.5"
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
                    'relative flex h-10 items-center justify-center rounded-full transition-colors',
                    isActive
                      ? 'text-white'
                      : 'text-zinc-500 hover:text-zinc-300',
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="floating-nav-pill"
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-full bg-white/[0.13]"
                    />
                  )}
                  <Icon
                    className="relative z-10 h-[20px] w-[20px]"
                    strokeWidth={isActive ? 2.2 : 1.75}
                  />
                </button>
              )
            })}
          </nav>

          {/* Bouton + flottant sombre vitré façon StrengthLog */}
          <motion.button
            type="button"
            onClick={onOpenLauncher}
            whileTap={{ scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 450, damping: 24 }}
            aria-label={t('Lancer une séance', 'Start a workout')}
            className="bento-glass flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border border-white/[0.14] text-white"
          >
            <Plus className="h-5 w-5" strokeWidth={2.2} />
          </motion.button>
        </motion.div>
      </div>
    </div>
  )
}
