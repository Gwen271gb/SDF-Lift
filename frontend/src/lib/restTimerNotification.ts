/**
 * Rest timer in the Android notification shade (native app only).
 * Shared by both interfaces (the classic one imports it with a relative path),
 * so it must not use the `@/` alias.
 *
 * The web app owns the timer: on every change of its state (start, pause,
 * +/- time, end) the native plugin receives the end time and draws the
 * countdown itself. Buttons pressed in the notification come back as actions.
 * The look follows the interface: "material" (theme color, Live Update on
 * Android 16+) or "classic" (plain, monochrome).
 */
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { useEffect, useRef } from 'react'

export type RestNotificationVariant = 'material' | 'classic'
export type RestNotificationAction = 'minus' | 'plus' | 'skip' | 'toggle'

interface UpdateOptions {
  state: 'running' | 'paused' | 'idle'
  variant: RestNotificationVariant
  countUp: boolean
  /** "Rest is over" alert (app in background): app rest sound / vibration settings. */
  alertSound: boolean
  alertVibrate: boolean
  endsAtMs?: number
  startedAtMs?: number
  remainingSeconds: number
  durationSeconds: number
  accentColor?: string
  title: string
  text: string
  labels: Record<string, string>
}

interface RestTimerNotificationPlugin {
  checkPermission(): Promise<{ granted: boolean }>
  requestPermission(): Promise<{ granted: boolean }>
  update(options: UpdateOptions): Promise<void>
  addListener(
    event: 'action',
    listener: (e: { action: RestNotificationAction }) => void,
  ): Promise<PluginListenerHandle>
}

const plugin = registerPlugin<RestTimerNotificationPlugin>('RestTimerNotification')

/** Only the Android app can show it. */
export function isRestNotificationSupported(): boolean {
  return Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('RestTimerNotification')
}

/** Asks for the notification permission (Android 13+); true when granted. */
export async function requestRestNotificationPermission(): Promise<boolean> {
  if (!isRestNotificationSupported()) return false
  try {
    return (await plugin.requestPermission()).granted
  } catch {
    return false
  }
}

const ASKED_KEY = 'sdf_lift_notification_permission_asked'

function permissionAsked(): boolean {
  try {
    return localStorage.getItem(ASKED_KEY) === '1'
  } catch {
    return true
  }
}

function markPermissionAsked() {
  try {
    localStorage.setItem(ASKED_KEY, '1')
  } catch {
    // Storage unavailable: asked again next time.
  }
}

export interface RestTimerSnapshot {
  running: boolean
  durationSeconds: number
  remainingSeconds: number
  lastUpdatedAtMs: number
}

interface Options {
  enabled: boolean
  variant: RestNotificationVariant
  timer: RestTimerSnapshot
  /** The rest timer is in use (a workout is going on and the timer is on). */
  active: boolean
  countUp: boolean
  /** Rest sound on (not silent) — used by the background "rest is over" alert. */
  alertSound: boolean
  /** "Fin du repos" vibration on. */
  alertVibrate: boolean
  lang: 'fr' | 'en'
  workoutTitle?: string
  /** Material: the theme's primary color (#rrggbb). */
  accentColor?: string
  onAction: (action: RestNotificationAction) => void
}

/**
 * Keeps the notification in step with the rest timer. Only real changes are
 * sent (not each second's tick): the end time stays the same while it runs.
 */
export function useRestTimerNotification({
  enabled,
  variant,
  timer,
  active,
  countUp,
  alertSound,
  alertVibrate,
  lang,
  workoutTitle,
  accentColor,
  onAction,
}: Options) {
  const supported = isRestNotificationSupported()
  const onActionRef = useRef(onAction)
  onActionRef.current = onAction

  useEffect(() => {
    if (!supported) return
    let handle: PluginListenerHandle | null = null
    let cancelled = false
    void plugin
      .addListener('action', (e) => onActionRef.current(e.action))
      .then((h) => {
        if (cancelled) void h.remove()
        else handle = h
      })
    return () => {
      cancelled = true
      void handle?.remove()
    }
  }, [supported])

  const atRest = countUp ? timer.remainingSeconds === 0 : timer.remainingSeconds === timer.durationSeconds
  const state: UpdateOptions['state'] =
    !enabled || !active ? 'idle' : timer.running ? 'running' : atRest ? 'idle' : 'paused'
  // Stable while running: lastUpdatedAtMs moves by whole seconds as remainingSeconds does.
  const anchorMs = countUp
    ? timer.lastUpdatedAtMs - timer.remainingSeconds * 1000
    : timer.lastUpdatedAtMs + timer.remainingSeconds * 1000
  const key =
    state === 'idle'
      ? 'idle'
      : `${state}|${variant}|${countUp}|${state === 'running' ? Math.round(anchorMs / 1000) : timer.remainingSeconds}|${timer.durationSeconds}|${accentColor}|${lang}|${workoutTitle}|${alertSound}|${alertVibrate}`

  // Empty at first: the first state is always sent, which also clears a
  // notification left by a previous page load (reload, interface switch).
  const sentKey = useRef('')
  const latest = useRef({ timer, anchorMs })
  latest.current = { timer, anchorMs }

  useEffect(() => {
    if (!supported || key === sentKey.current) return
    sentKey.current = key
    const en = lang === 'en'
    const t = (fr: string, enText: string) => (en ? enText : fr)
    const { timer: tm, anchorMs: anchor } = latest.current
    const send = () =>
      plugin.update({
        state,
        variant,
        countUp,
        alertSound,
        alertVibrate,
        endsAtMs: !countUp ? anchor : undefined,
        startedAtMs: countUp ? anchor : undefined,
        remainingSeconds: tm.remainingSeconds,
        durationSeconds: tm.durationSeconds,
        accentColor: variant === 'material' ? accentColor : undefined,
        title: t('Temps de repos', 'Rest time'),
        text: workoutTitle ?? '',
        labels: {
          minus: '−15 s',
          plus: '+15 s',
          skip: t('Passer', 'Skip'),
          pause: 'Pause',
          resume: t('Reprendre', 'Resume'),
          paused: t('En pause', 'Paused'),
          done: t('Repos terminé', 'Rest is over'),
          doneText: t('C’est reparti pour la série suivante', 'Time for your next set'),
        },
      })
    // The first rest that starts asks for the permission (once), right when
    // the notification is about to be useful.
    const ready =
      state === 'running'
        ? plugin.checkPermission().then(({ granted }) => {
            if (granted || permissionAsked()) return
            markPermissionAsked()
            return plugin.requestPermission().then(() => undefined)
          })
        : Promise.resolve()
    void ready
      .then(send)
      .catch(() => {
        sentKey.current = ''
      })
  }, [supported, key, state, variant, countUp, alertSound, alertVibrate, accentColor, lang, workoutTitle])
}
