import { ApiError, type TokenOut } from '@/lib/api'
import { call } from '@/lib/api.account'

/**
 * Admin panel endpoints (/api/admin/*). The admin role is granted on the server only; every
 * call needs the short-lived X-Admin-Token obtained by typing the password again (unlock).
 * The token lives in memory only: closing the app locks the panel.
 */

export interface AdminUser {
  id: number
  username: string
  display_name: string | null
  created_at: number
  last_seen_at: number | null
  workouts: number
  is_admin: boolean
  disabled: boolean
  is_you: boolean
}

export interface AdminLogEntry {
  at: number
  admin_username: string
  action: string
  target: string | null
  ip: string | null
}

export const ADMIN_UNLOCK_REQUIRED = 'admin_unlock_required'

let adminToken: { token: string; expiresAt: number } | null = null

export function isAdminUnlocked(): boolean {
  return adminToken !== null && adminToken.expiresAt > Date.now()
}

export function lockAdmin(): void {
  adminToken = null
}

/** True when the server asks for the password again (token expired or revoked). */
export function isAdminLocked(err: unknown): boolean {
  return err instanceof ApiError && err.status === 403 && err.message === ADMIN_UNLOCK_REQUIRED
}

export async function apiAdminUnlock(password: string): Promise<void> {
  const res = await call<{ admin_token: string; expires_in: number }>('/admin/unlock', {
    method: 'POST',
    body: { password },
  })
  // A little margin so a request never leaves with a token about to expire.
  adminToken = { token: res.admin_token, expiresAt: Date.now() + (res.expires_in - 20) * 1000 }
}

function adminCall<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  if (!isAdminUnlocked()) return Promise.reject(new ApiError(403, ADMIN_UNLOCK_REQUIRED))
  return call<T>(path, { ...init, headers: { 'X-Admin-Token': adminToken!.token } }).catch((err) => {
    if (isAdminLocked(err)) lockAdmin()
    throw err
  })
}

export const apiAdminUsers = () => adminCall<AdminUser[]>('/admin/users')

export const apiAdminLog = (limit = 100) => adminCall<AdminLogEntry[]>(`/admin/log?limit=${limit}`)

export const apiAdminResetPassword = (id: number) =>
  adminCall<{ username: string; temporary_password: string }>(`/admin/users/${id}/reset-password`, {
    method: 'POST',
  })

export const apiAdminSetDisabled = (id: number, disabled: boolean) =>
  adminCall<void>(`/admin/users/${id}/disable`, { method: 'POST', body: { disabled } })

export const apiAdminDeleteUser = (id: number, confirmUsername: string) =>
  adminCall<void>(`/admin/users/${id}/delete`, {
    method: 'POST',
    body: { confirm_username: confirmUsername },
  })

/** New server key (random when `newKey` is empty). Every other device is signed out. */
export const apiAdminChangeServerKey = (password: string, newKey?: string) =>
  adminCall<TokenOut & { server_key: string }>('/admin/server-key', {
    method: 'POST',
    body: { password, new_key: newKey?.trim() || null },
  })
