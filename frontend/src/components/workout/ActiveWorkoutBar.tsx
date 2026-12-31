import { useState } from 'react'
import { Dumbbell, Pause, Play, Timer } from 'lucide-react'
import { RestTimerKeypadDrawer } from '@/components/workout/RestTimerKeypadDrawer'
import { getWorkoutColorHex } from '@/data/workoutColors'
import { useI18n } from '@/lib/i18n'
import {
  computeRestTimerProgress,
  formatRestMMSS,
} from '@/lib/workoutTools'
import { useLiveRest, useSessionElapsed } from '@/lib/liveClock'
import { useAppData } from '@/store/AppDataContext'
import { cn } from '@/lib/utils'
import { IconButton } from '@/components/ui/IconButton'
import { WavyProgress } from '@/components/ui/WavyProgress'
import { MaterialShape } from '@/components/ui/MaterialShape'

interface ActiveWorkoutBarProps {
  onOpenTimerSettings?: () => void
}

export function ActiveWorkoutBar({
  onOpenTimerSettings,
}: ActiveWorkoutBarProps) {
  const {
    activeSession,
    activeSessionOpen,
    setActiveSessionOpen,
    settings,
    restTimer: restAnchor,
    toggleRestTimer,
    startRestTimer,
    resetRestTimer,
  } = useAppData()

  const { t } = useI18n()
  const [keypadOpen, setKeypadOpen] = useState(false)
  // Only this bar follows the clocks, second by second.
  const restTimer = useLiveRest(restAnchor, Boolean(settings.restTimerCountUp))
  const elapsedSeconds = useSessionElapsed(activeSession)

  if (!activeSession) return null

  const timerEnabled = settings.restTimerEnabled ?? true

  // Si le chrono est désactivé dans les paramètres et qu'on est déjà sur la séance active, on masque la barre
  if (!timerEnabled && activeSessionOpen) return null
  // Modification d'une séance passée : pas de chrono de repos
  const isEditing = Boolean(activeSession.editingLogId)
  if (isEditing && activeSessionOpen) return null

  const accentHex = getWorkoutColorHex(activeSession.colorId)
  const formattedRest = formatRestMMSS(restTimer.remainingSeconds)
  const isLarge = Boolean(settings.largeActiveWorkoutBar)
  const showProgress = Boolean(settings.restTimerShowProgress ?? true)
  const progress = timerEnabled
    ? computeRestTimerProgress(
        restTimer.remainingSeconds,
        restTimer.durationSeconds,
        Boolean(settings.restTimerCountUp),
        restTimer.running,
      )
    : 0

  // idle = not started for this set yet; paused = stopped mid-countdown.
  const atStart = settings.restTimerCountUp
    ? restTimer.remainingSeconds === 0
    : restTimer.remainingSeconds === restTimer.durationSeconds
  const restState: 'running' | 'paused' | 'idle' = restTimer.running
    ? 'running'
    : atStart
      ? 'idle'
      : 'paused'

  const elapsedMin = Math.floor(elapsedSeconds / 60)
  const elapsedLabel =
    elapsedMin >= 60
      ? `${Math.floor(elapsedMin / 60)}h${String(elapsedMin % 60).padStart(2, '0')}`
      : `${elapsedMin} min`

  return (
    <div>
      {/* Pilule persistante au-dessus de la FloatingNavBar */}
      {activeSessionOpen ? (
        <div
          data-active-workout-bar="open"
          data-bar-size={isLarge ? 'large' : 'compact'}
          data-rest-state={restState}
          className={cn(
            'bento-glass relative overflow-hidden px-4',
            restState === 'idle' ? 'rounded-full py-2.5' : 'rounded-[32px] pt-3 pb-4',
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {restState === 'idle' && (
                <MaterialShape shape="cookie6" fill="fill-secondary-container" className="h-11 w-11 shrink-0 text-on-secondary-container">
                  <Timer className="h-5 w-5" />
                </MaterialShape>
              )}
              <div className="min-w-0">
                <span className="block truncate text-label-large text-on-surface-variant">
                  {restState === 'running'
                    ? t('Repos entre les séries', 'Rest between sets')
                    : restState === 'paused'
                      ? activeSession.paused
                        ? t('Repos en pause (séance en pause)', 'Rest paused (workout paused)')
                        : t('Repos en pause', 'Rest paused')
                      : t('Repos après chaque série', 'Rest after each set')}
                </span>
                <button
                  type="button"
                  onClick={() => setKeypadOpen(true)}
                  aria-label={t('Régler le chronomètre de repos', 'Set rest timer')}
                  className={cn(
                    'block text-left leading-none font-[700] tracking-[-0.02em] tabular-nums',
                    restState === 'idle'
                      ? 'mt-0.5 text-title-large-emphasized text-on-surface'
                      : isLarge
                        ? 'text-[52px] text-on-surface'
                        : 'text-[40px] text-on-surface',
                    restState === 'paused' && 'opacity-60',
                  )}
                >
                  {formattedRest}
                </button>
              </div>
            </div>
            <IconButton
              icon={restTimer.running ? Pause : Play}
              size={restState === 'idle' ? 'lg' : 'xl'}
              square={restState !== 'idle'}
              wide={restState !== 'idle'}
              variant={restState === 'idle' ? 'tonal' : 'container'}
              iconClassName="fill-current"
              selected={restTimer.running}
              label={
                restTimer.running
                  ? t('Mettre en pause le repos', 'Pause rest timer')
                  : t('Lancer le repos', 'Start rest timer')
              }
              data-haptic="toggle"
              onClick={toggleRestTimer}
            />
          </div>
          {showProgress && restState !== 'idle' && (
            <WavyProgress
              progress={progress}
              animated={restTimer.running}
              // Whole bar in the theme's primary color (track = a faded primary).
              trackClassName="stroke-primary/30"
              className="mt-3"
            />
          )}
        </div>
      ) : (
        <div
          data-active-workout-bar="minimized"
          data-bar-size={isLarge ? 'large' : 'compact'}
          className={cn(
            'bento-glass relative flex items-center justify-between overflow-hidden rounded-full transition-all',
            isLarge ? 'h-[62px] pr-5 pl-3.5' : 'h-11 pr-4 pl-3',
          )}
        >
          {timerEnabled && showProgress && progress > 0 && (
            <span
              data-timer-progress="true"
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 bg-primary/30 transition-[width] duration-700 ease-linear"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          )}

          <button
            type="button"
            onClick={() => setActiveSessionOpen(true)}
            className="relative z-10 flex min-w-0 flex-1 items-center gap-2.5 text-left"
          >
            <span
              className={cn(
                'flex shrink-0 items-center justify-center rounded-full',
                isLarge ? 'h-9 w-9' : 'h-6 w-6',
              )}
              style={{ backgroundColor: `${accentHex}25`, color: accentHex }}
            >
              <Dumbbell className={isLarge ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
            </span>
            <div className="min-w-0">
              <p
                className={cn(
                  'truncate font-semibold text-on-surface',
                  isLarge
                    ? 'text-body-large leading-tight'
                    : 'text-body-medium font-medium',
                )}
              >
                {activeSession.title}
              </p>
              {isLarge && (
                <p className="text-label-small text-on-surface-variant tabular-nums">
                  {isEditing
                    ? t('Modification en cours', 'Editing workout')
                    : `${t('Séance en cours', 'Active workout')} · ${elapsedLabel}`}
                </p>
              )}
            </div>
          </button>

          {isEditing ? (
            <span className="relative z-10 ml-2 shrink-0 rounded-full bg-warning/15 px-2.5 py-1 text-label-small font-semibold text-warning">
              {t('Modif.', 'Edit')}
            </span>
          ) : timerEnabled ? (
            <button
              type="button"
              onClick={() => setKeypadOpen(true)}
              aria-label={t('Régler le chronomètre de repos', 'Set rest timer')}
              className={cn(
                'relative z-10 ml-2 shrink-0 tracking-tight text-on-surface tabular-nums',
                isLarge ? 'text-headline-medium font-extrabold' : 'text-title-medium font-bold',
              )}
            >
              {formattedRest}
            </button>
          ) : (
            <span
              className={cn(
                'relative z-10 ml-2 shrink-0 text-on-surface-variant tabular-nums',
                isLarge ? 'text-body-medium font-semibold' : 'text-body-small font-medium',
              )}
            >
              {elapsedLabel}
            </span>
          )}
        </div>
      )}

      {/* Tiroir pavé numérique StrengthLog */}
      <RestTimerKeypadDrawer
        open={keypadOpen}
        onOpenChange={setKeypadOpen}
        initialSeconds={
          settings.restTimerCountUp
            ? restTimer.durationSeconds
            : restTimer.remainingSeconds
        }
        onConfirm={(nextSec) => startRestTimer(nextSec)}
        onOpenSettings={onOpenTimerSettings}
        // A rest under way: show where it started from, and let it be skipped.
        runningRest={
          restState === 'idle'
            ? undefined
            : {
                durationSeconds: restTimer.baseSeconds ?? restTimer.durationSeconds,
                currentSeconds: restTimer.remainingSeconds,
                countUp: Boolean(settings.restTimerCountUp),
              }
        }
        onSkip={
          restState === 'idle'
            ? undefined
            : () => resetRestTimer(restTimer.baseSeconds ?? restTimer.durationSeconds)
        }
      />
    </div>
  )
}
