import type { SyncDocWire } from '@/lib/sync'

const AUTH_KEY = 'sdf_lift_auth_v1'

export interface AuthState {
  token: string
  username: string
  /** ms epoch */
  expiresAt: number
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function loadAuth(): AuthState | null {
  try {
    const raw = localStorage.getItem(AUTH_KEY)
    if (!raw) return null
    const a = JSON.parse(raw) as Partial<AuthState>
    if (
      typeof a.token === 'string' &&
      typeof a.username === 'string' &&
      typeof a.expiresAt === 'number' &&
      a.expiresAt > Date.now()
    ) {
      return { token: a.token, username: a.username, expiresAt: a.expiresAt }
    }
  } catch {
    // ignore
  }
  return null
}

export function saveAuth(auth: AuthState): void {
  try {
    localStorage.setItem(AUTH_KEY, JSON.stringify(auth))
  } catch {
    // ignore quota errors
  }
}

export function clearAuth(): void {
  try {
    localStorage.removeItem(AUTH_KEY)
  } catch {
    // ignore
  }
}

async function request<T>(
  path: string,
  init: { method?: string; body?: unknown; token?: string },
): Promise<T> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 20_000)
  try {
    const res = await fetch(`/api${path}`, {
      method: init.method ?? 'GET',
      headers: {
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    })
    if (!res.ok) {
      let detail = ''
      try {
        const j = (await res.json()) as { detail?: unknown }
        if (typeof j.detail === 'string') detail = j.detail
      } catch {
        // non-JSON error body
      }
      throw new ApiError(res.status, detail || `HTTP ${res.status}`)
    }
    if (res.status === 204) return undefined as T
    return (await res.json()) as T
  } finally {
    window.clearTimeout(timer)
  }
}

export interface TokenOut {
  access_token: string
  token_type?: string
  expires_in: number
}

function toAuth(username: string, t: TokenOut): AuthState {
  return {
    token: t.access_token,
    username: username.trim().toLowerCase(),
    expiresAt: Date.now() + t.expires_in * 1000,
  }
}

export async function apiLogin(username: string, password: string): Promise<AuthState> {
  const t = await request<TokenOut>('/auth/login', {
    method: 'POST',
    body: { username: username.trim(), password },
  })
  return toAuth(username, t)
}

export async function apiRegister(
  username: string,
  password: string,
  inviteCode: string,
): Promise<AuthState> {
  const t = await request<TokenOut>('/auth/register', {
    method: 'POST',
    body: { username: username.trim(), password, invite_code: inviteCode.trim() },
  })
  return toAuth(username, t)
}

export function apiPull(
  token: string,
  since: number,
): Promise<{ docs: SyncDocWire[]; server_time: number }> {
  const activeToken = loadAuth()?.token ?? token
  return request('/sync?since=' + Math.max(0, Math.floor(since)), { token: activeToken })
}

export function apiPush(
  token: string,
  docs: SyncDocWire[],
): Promise<{
  accepted: { kind: string; id: string }[]
  rejected: { kind: string; id: string; reason: string }[]
  server_time: number
}> {
  const activeToken = loadAuth()?.token ?? token
  return request('/sync', { method: 'POST', body: { docs }, token: activeToken })
}
