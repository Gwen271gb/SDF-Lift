import { ApiError, getApiBaseUrl, loadAuth, type TokenOut } from '@/lib/api'
import type { SetType, WorkoutColorToken } from '@/types/workout'

/** Account + friends endpoints. They read the stored token; they throw if logged out. */

export interface MeOut {
  id: number
  username: string
  display_name: string | null
  share_with_friends: boolean
}

export interface FriendOut {
  username: string
  display_name: string | null
  workouts_last_30d: number
  last_workout_at: string | null
}

export interface FeedWorkout {
  username: string
  display_name: string | null
  id: string
  title: string
  startedAt: string
  durationMinutes: number
  colorId: WorkoutColorToken
  exercises: { exerciseId: string; sets: { weightKg: number; reps: number; type?: SetType }[] }[]
}

async function call<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const auth = loadAuth()
  if (!auth) throw new Error('not-authenticated')
  const baseUrl = getApiBaseUrl()
  if (!baseUrl) throw new ApiError(0, 'no-server')
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 20_000)
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: init.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${auth.token}`,
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    })
    if (!res.ok) throw new ApiError(res.status, `HTTP ${res.status}`)
    if (res.status === 204) return undefined as T
    return (await res.json()) as T
  } finally {
    window.clearTimeout(timer)
  }
}

export const apiGetMe = () => call<MeOut>('/me')

export const apiPatchMe = (patch: { display_name?: string; share_with_friends?: boolean }) =>
  call<MeOut>('/me', { method: 'PATCH', body: patch })

export const apiChangePassword = (current_password: string, new_password: string) =>
  call<TokenOut>('/me/password', { method: 'POST', body: { current_password, new_password } })

export const apiFriends = () => call<FriendOut[]>('/friends')

export const apiFeed = (limit: number, before?: string) =>
  call<FeedWorkout[]>(
    `/friends/feed?limit=${limit}${before ? `&before=${encodeURIComponent(before)}` : ''}`,
  )
