import { useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { haptic } from '@/lib/haptics'
import { useI18n } from '@/lib/i18n'
import { Plus } from 'lucide-react'
import { motion } from 'motion/react'
import { ActiveWorkoutBar } from '@/components/workout/ActiveWorkoutBar'
import { SetKeypad } from '@/components/workout/SetKeypad'
import { useNavHiddenWhileTyping } from '@/lib/setKeypad'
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
  const slide = useSlideToSwitch(activeTab, onTabChange)
  const activeIndex = NAV_TABS.findIndex((tab) => tab.id === activeTab)
  const navHidden = useNavHiddenWhileTyping()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md bg-gradient-to-t from-surface via-surface/95 to-transparent px-4 pt-7 pb-safe">
      <div className="pointer-events-auto flex flex-col gap-2 pb-1">
        <SetKeypad onExitComplete={navHidden.reveal} />
        <ActiveWorkoutBar onOpenTimerSettings={onOpenTimerSettings} />

        {/* Hidden while typing; comes back with a short rise once the keypad is closed. */}
        <motion.div
          initial={false}
          animate={navHidden.hidden ? { opacity: 0, y: 16 } : { opacity: 1, y: 0 }}
          transition={springs.fastSpatial}
          className={cn('flex items-center gap-3', navHidden.hidden && 'hidden')}
        >
          {/* Icon-only M3 Expressive navigation bar: a wide pill indicator slides
              (spring) to the active destination; labels stay for screen readers. */}
          <nav
            aria-label={t('Navigation principale', 'Main navigation')}
            {...slide}
            className="relative flex h-[72px] flex-1 touch-none items-center rounded-full bg-surface-container-high px-1.5 shadow-[0_4px_12px_rgb(0_0_0/0.35)]"
          >
            {/* One indicator moved with a transform inside the bar (one slot per
                destination). A shared-layout animation (layoutId) measured it on the
                whole screen: when the page scrolled or the screen was resized
                (keyboard) at the wrong time, it flew in from the bottom of the screen. */}
            {activeIndex >= 0 && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-1.5 inset-y-2">
                <motion.div
                  initial={false}
                  animate={{ x: `${activeIndex * 100}%` }}
                  transition={springs.defaultSpatial}
                  className="h-full px-1"
                  style={{ width: `${100 / NAV_TABS.length}%` }}
                >
                  <div className="h-full rounded-full bg-primary" />
                </motion.div>
              </div>
            )}
            {NAV_TABS.map(({ id, label: labelFr, labelEn, icon: Icon }) => {
              const label = isEn ? labelEn : labelFr
              const isActive = activeTab === id
              return (
                <motion.button
                  key={id}
                  type="button"
                  data-tab={id}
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
        </motion.div>
      </div>
    </div>
  )
}

/** Horizontal movement (px) after which a press becomes a slide. */
const SLIDE_SLOP_PX = 10

/**
 * Hold a finger on the navigation bar and slide it: the destination under the
 * finger opens as it goes (with a tick), like scrubbing. A plain tap still
 * works as a click; the click after a slide is swallowed.
 */
function useSlideToSwitch(activeTab: AppTabId, onTabChange: (tab: AppTabId) => void) {
  const state = useRef({ pointerId: -1, startX: 0, sliding: false, current: activeTab, swallowClick: false })

  const tabAt = (nav: HTMLElement, x: number): AppTabId | null => {
    const buttons = nav.querySelectorAll<HTMLElement>('[data-tab]')
    for (const b of buttons) {
      const r = b.getBoundingClientRect()
      if (x >= r.left && x < r.right) return b.dataset.tab as AppTabId
    }
    // Past the ends: the first or last destination.
    if (buttons.length === 0) return null
    const first = buttons[0].getBoundingClientRect()
    return (x < first.left ? buttons[0] : buttons[buttons.length - 1]).dataset.tab as AppTabId
  }

  return {
    onPointerDown(e: ReactPointerEvent<HTMLElement>) {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      state.current = { pointerId: e.pointerId, startX: e.clientX, sliding: false, current: activeTab, swallowClick: false }
    },
    onPointerMove(e: ReactPointerEvent<HTMLElement>) {
      const st = state.current
      if (e.pointerId !== st.pointerId) return
      if (!st.sliding) {
        if (Math.abs(e.clientX - st.startX) < SLIDE_SLOP_PX) return
        st.sliding = true
        e.currentTarget.setPointerCapture(e.pointerId)
      }
      const tab = tabAt(e.currentTarget, e.clientX)
      if (tab && tab !== st.current) {
        st.current = tab
        haptic('select')
        onTabChange(tab)
      }
    },
    onPointerUp(e: ReactPointerEvent<HTMLElement>) {
      const st = state.current
      if (e.pointerId !== st.pointerId) return
      st.swallowClick = st.sliding
      st.pointerId = -1
      st.sliding = false
    },
    onPointerCancel() {
      state.current.pointerId = -1
      state.current.sliding = false
    },
    onClickCapture(e: ReactMouseEvent) {
      if (!state.current.swallowClick) return
      state.current.swallowClick = false
      e.stopPropagation()
      e.preventDefault()
    },
  }
}
