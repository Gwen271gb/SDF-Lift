/**
 * Friends' personal records, notified on the phone.
 * Shared by both interfaces (the classic one imports it with a relative path),
 * so it must only use relative imports.
 *
 * The server finds the records (GET /api/friends/prs, from the workouts friends
 * share). Two ways to show them:
 * - Android app: a background check (WorkManager, about every 15 min, even with
 *   the app closed) posts a system notification. The web app only hands it the
 *   server address, the session token and the exercise names.
 * - Web / PWA: checked while the app is open (start, back to the foreground,
 *   every 10 min) and shown as a toast.
 * The first check of an account only marks the records already there as seen:
 * no flood of old records after signing in.
 */
import { Capacitor, registerPlugin } from '@capacitor/core'
import { useEffect, useRef } from 'react'
import { getApiBaseUrl, isNativeApp } from './api'
import { call } from './api.account'

export interface FriendPr {
  username: string
  display_name: string | null
  workout_id: string
  workout_title: string
  startedAt: string
  exerciseId: string
  exerciseName: string | null
  kind: 'weight' | 'e1rm'
  weightKg: number
  reps: number
  e1rmKg: number
}

interface FriendPrsOut {
  server_time: number
  items: FriendPr[]
}

export const fetchFriendPrs = (since: number) => call<FriendPrsOut>(`/friends/prs?since=${since}`)

export function friendPrKey(pr: Pick<FriendPr, 'username' | 'workout_id' | 'exerciseId'>): string {
  return `${pr.username}|${pr.workout_id}|${pr.exerciseId}`
}

function formatKg(kg: number, en: boolean): string {
  const rounded = Math.round(kg * 10) / 10
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
  return en ? text : text.replace('.', ',')
}

/** Notification text of a record. */
export function describeFriendPr(
  pr: FriendPr,
  en: boolean,
  nameOf: (exerciseId: string) => string | undefined,
): { title: string; body: string } {
  const who = pr.display_name || pr.username
  const exercise = pr.exerciseName || nameOf(pr.exerciseId) || pr.exerciseId
  const load = `${formatKg(pr.weightKg, en)} kg × ${pr.reps}`
  const detail =
    pr.kind === 'e1rm'
      ? `${load} (${en ? 'est. 1RM' : '1RM estimé'} ${formatKg(pr.e1rmKg, en)} kg)`
      : load
  return {
    title: en ? `🏆 ${who} set a new record` : `🏆 ${who} bat un record`,
    body: `${exercise} · ${detail}`,
  }
}

// ---- Seen records (web) ----

const STATE_KEY = 'sdf_lift_friend_prs_v1'
const MAX_SEEN = 300

interface SeenState {
  /** Account the state belongs to (another account starts again from scratch). */
  account: string
  since: number
  seen: string[]
}

function loadSeen(account: string): SeenState | null {
  try {
    const raw = localStorage.getItem(STATE_KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as Partial<SeenState>
    if (s.account !== account || typeof s.since !== 'number' || !Array.isArray(s.seen)) return null
    return { account, since: s.since, seen: s.seen.filter((k): k is string => typeof k === 'string') }
  } catch {
    return null
  }
}

function saveSeen(state: SeenState) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify({ ...state, seen: state.seen.slice(-MAX_SEEN) }))
  } catch {
    // Storage full: records may be shown again, nothing worse.
  }
}

/**
 * One check: returns the records not seen yet (none on an account's first
 * check) and remembers them as seen.
 */
export async function checkFriendPrs(account: string): Promise<FriendPr[]> {
  const previous = loadSeen(account)
  const res = await fetchFriendPrs(previous?.since ?? 0)
  const seen = new Set(previous?.seen ?? [])
  const fresh = previous ? res.items.filter((pr) => !seen.has(friendPrKey(pr))) : []
  for (const pr of res.items) seen.add(friendPrKey(pr))
  saveSeen({ account, since: res.server_time, seen: [...seen] })
  return fresh
}

// ---- Android background check ----

interface FriendPrsPlugin {
  configure(options: {
    enabled: boolean
    baseUrl?: string
    token?: string
    account?: string
    /** Exercise id -> name, for the notification text (the background check has no catalog). */
    names?: Record<string, string>
    lang: 'fr' | 'en'
  }): Promise<void>
}

const nativePlugin = registerPlugin<FriendPrsPlugin>('FriendPrs')

function nativeSupported(): boolean {
  return Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('FriendPrs')
}

const WEB_INTERVAL_MS = 10 * 60_000

interface Options {
  /** Signed in, real data, setting on. */
  enabled: boolean
  account: string | null
  token: string | null
  lang: 'fr' | 'en'
  /** Exercise names in the app's language (catalog + own exercises). */
  exerciseNames: () => Record<string, string>
  nameOf: (exerciseId: string) => string | undefined
  /** Web: shows a record in the app. */
  show: (text: { title: string; body: string }) => void
}

export function useFriendPrNotifications({ enabled, account, token, lang, exerciseNames, nameOf, show }: Options) {
  const latest = useRef({ exerciseNames, nameOf, show })
  latest.current = { exerciseNames, nameOf, show }
  const native = nativeSupported()

  // Android: hand the background check what it needs (and stop it when off).
  useEffect(() => {
    if (!native) return
    const baseUrl = getApiBaseUrl()
    const on = enabled && Boolean(account && token && baseUrl)
    void nativePlugin
      .configure(
        on
          ? {
              enabled: true,
              baseUrl: baseUrl ?? undefined,
              token: token ?? undefined,
              account: account ?? undefined,
              names: latest.current.exerciseNames(),
              lang,
            }
          : { enabled: false, lang },
      )
      .catch(() => undefined)
  }, [native, enabled, account, token, lang])

  // Web / PWA: check while the app is open.
  useEffect(() => {
    if (native || isNativeApp() || !enabled || !account) return
    let stopped = false
    let running = false
    const run = async () => {
      if (running || stopped || !navigator.onLine) return
      running = true
      try {
        const fresh = await checkFriendPrs(account)
        if (stopped) return
        const en = lang === 'en'
        // A few at most: older ones are only marked as seen.
        for (const pr of fresh.slice(0, 3)) latest.current.show(describeFriendPr(pr, en, latest.current.nameOf))
      } catch {
        // Older server without the route, offline, signed out: try again later.
      } finally {
        running = false
      }
    }
    void run()
    const interval = window.setInterval(() => void run(), WEB_INTERVAL_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void run()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [native, enabled, account, lang])
}
