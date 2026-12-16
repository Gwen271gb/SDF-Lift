import { apiRequest, loadAuth, type TokenOut } from './api'
import type { SetType, WorkoutColorToken } from '../types/workout'

/** Account + friends endpoints. They read the stored token; they throw if logged out. */

export interface MeOut {
  id: number
  username: string
  display_name: string | null
  share_with_friends: boolean
  /** Admin panel available (role granted on the server only). */
  is_admin?: boolean
  /** Version of the profile picture, null without one (absent on older servers). */
  avatar_version?: number | null
}

export interface FriendOut {
  username: string
  display_name: string | null
  workouts_last_30d: number
  last_workout_at: string | null
  avatar_version?: number | null
}

export interface FeedWorkout {
  username: string
  display_name: string | null
  avatar_version?: number | null
  id: string
  title: string
  startedAt: string
  durationMinutes: number
  colorId: WorkoutColorToken
  exercises: { exerciseId: string; sets: { weightKg: number; reps: number; type?: SetType }[] }[]
}

export function call<T>(
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<T> {
  const auth = loadAuth()
  if (!auth) return Promise.reject(new Error('not-authenticated'))
  return apiRequest<T>(path, { ...init, token: auth.token })
}

export const apiGetMe = () => call<MeOut>('/me')

export const apiPatchMe = (patch: { display_name?: string; share_with_friends?: boolean }) =>
  call<MeOut>('/me', { method: 'PATCH', body: patch })

export const apiChangePassword = (current_password: string, new_password: string) =>
  call<TokenOut>('/me/password', { method: 'POST', body: { current_password, new_password } })

/** `image`: data URL of a small square picture (see avatar.ts). */
export const apiPutAvatar = (image: string) => call<MeOut>('/me/avatar', { method: 'PUT', body: { image } })

export const apiDeleteAvatar = () => call<MeOut>('/me/avatar', { method: 'DELETE' })

/** 404 if the user has no picture (or does not share with friends). */
export const apiUserAvatar = (username: string) =>
  call<{ image: string; version: number }>(`/users/${encodeURIComponent(username)}/avatar`)

export const apiFriends = () => call<FriendOut[]>('/friends')

/**
 * Friends' workouts, newest first. `user` keeps one friend's; older servers ignore it,
 * so callers filter by username too.
 */
export const apiFeed = (limit: number, before?: string, user?: string) => {
  const params = new URLSearchParams({ limit: String(limit) })
  if (before) params.set('before', before)
  if (user) params.set('user', user)
  return call<FeedWorkout[]>(`/friends/feed?${params}`)
}
