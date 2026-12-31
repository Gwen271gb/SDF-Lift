import { useState } from 'react'
import { Dumbbell, Pause, Play } from 'lucide-react'
import { RestTimerKeypadDrawer } from '@/components/workout/RestTimerKeypadDrawer'
import { getWorkoutColorHex } from '@/data/workoutColors'
import { useI18n } from '@/lib/i18n'
import {
  computeRestTimerProgress,
  formatRestMMSS,
} from '@/lib/workoutTools'
import { useLiveRest, useSessionElapsed } from '../../../../src/lib/liveClock'
import { useAppData } from '@/store/AppDataContext'
import { cn } from '@/lib/utils'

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
          className={cn(
            'bento-glass relative flex items-center justify-between overflow-hidden rounded-full transition-all',
            isLarge ? 'h-[62px] px-5' : 'h-11 px-4',
          )}
        >
          {/* Barre de progression fluide en arrière-plan */}
          {showProgress && progress > 0 && (
            <span
              data-timer-progress="true"
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 bg-white/[0.1] transition-[width] duration-700 ease-linear"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          )}

          <span
            aria-hidden="true"
            className={cn('relative z-10 shrink-0', isLarge ? 'w-10' : 'w-8')}
          />
          <button
            type="button"
            onClick={() => setKeypadOpen(true)}
            aria-label={t('Régler le chronomètre de repos', 'Set rest timer')}
            className={cn(
              'relative z-10 flex-1 text-center font-bold tracking-tight text-white tabular-nums',
              isLarge ? 'text-[34px] leading-none font-extrabold' : 'text-[21px]',
            )}
          >
            {formattedRest}
          </button>
          <button
            type="button"
            onClick={toggleRestTimer}
            aria-label={
              restTimer.running
                ? t('Mettre en pause le repos', 'Pause rest timer')
                : t('Lancer le repos', 'Start rest timer')
            }
            className={cn(
              'relative z-10 flex shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-white active:scale-90',
              isLarge ? 'h-10 w-10' : 'h-8 w-8',
            )}
          >
            {restTimer.running ? (
              <Pause
                className={cn('fill-white', isLarge ? 'h-4 w-4' : 'h-3.5 w-3.5')}
              />
            ) : (
              <Play
                className={cn('fill-white', isLarge ? 'h-4 w-4' : 'h-3.5 w-3.5')}
              />
            )}
          </button>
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
              className="pointer-events-none absolute inset-y-0 left-0 bg-white/[0.1] transition-[width] duration-700 ease-linear"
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
                  'truncate font-semibold text-white',
                  isLarge
                    ? 'text-[15px] leading-tight'
                    : 'text-[13px] font-medium',
                )}
              >
                {activeSession.title}
              </p>
              {isLarge && (
                <p className="text-[11px] text-zinc-400 tabular-nums">
                  {isEditing
                    ? t('Modification en cours', 'Editing workout')
                    : `${t('Séance en cours', 'Active workout')} · ${elapsedLabel}`}
                </p>
              )}
            </div>
          </button>

          {isEditing ? (
            <span className="relative z-10 ml-2 shrink-0 rounded-full bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300">
              {t('Modif.', 'Edit')}
            </span>
          ) : timerEnabled ? (
            <button
              type="button"
              onClick={() => setKeypadOpen(true)}
              aria-label={t('Régler le chronomètre de repos', 'Set rest timer')}
              className={cn(
                'relative z-10 ml-2 shrink-0 tracking-tight text-white tabular-nums',
                isLarge ? 'text-[26px] font-extrabold' : 'text-[18px] font-bold',
              )}
            >
              {formattedRest}
            </button>
          ) : (
            <span
              className={cn(
                'relative z-10 ml-2 shrink-0 text-zinc-400 tabular-nums',
                isLarge ? 'text-sm font-semibold' : 'text-xs font-medium',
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
      />
    </div>
  )
}
