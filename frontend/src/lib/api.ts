import { Capacitor } from '@capacitor/core'
import type { SyncDocWire } from '@/lib/sync'

const AUTH_KEY = 'sdf_lift_auth_v1'
export const SERVER_URL_KEY = 'sdf_lift_server_url_v1'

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

export type ServerUrlValidation =
  | { ok: true; url: string }
  | { ok: false; reason: 'empty' | 'invalid' | 'https-required' }

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform()
  } catch {
    return false
  }
}

function isLocalOrPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host === '::1') return true
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (!match) return false
  const octets = match.slice(1).map(Number)
  if (octets.some((n) => n < 0 || n > 255)) return false
  const [a, b] = octets
  if (a === 127) return true
  if (a === 10) return true
  if (a === 192 && b === 168) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  return false
}

export function validateServerUrl(raw: string): ServerUrlValidation {
  const trimmed = raw.trim()
  if (!trimmed) return { ok: false, reason: 'empty' }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return { ok: false, reason: 'invalid' }
  }

  if (!parsed.hostname || parsed.username || parsed.password || parsed.search || parsed.hash) {
    return { ok: false, reason: 'invalid' }
  }

  if (parsed.protocol === 'http:') {
    if (!isLocalOrPrivateHost(parsed.hostname)) {
      return { ok: false, reason: 'https-required' }
    }
  } else if (parsed.protocol !== 'https:') {
    return { ok: false, reason: 'invalid' }
  }

  let cleanPath = parsed.pathname.replace(/\/+$/, '')
  if (cleanPath === '/api') {
    cleanPath = ''
  } else if (cleanPath.endsWith('/api')) {
    cleanPath = cleanPath.slice(0, -4)
  }

  return { ok: true, url: `${parsed.origin}${cleanPath}` }
}

export function loadServerUrl(): string | null {
  try {
    const raw = localStorage.getItem(SERVER_URL_KEY)
    if (!raw) return null
    const res = validateServerUrl(raw)
    return res.ok ? res.url : null
  } catch {
    return null
  }
}

export function saveServerUrl(raw: string): string | null {
  const trimmed = raw.trim()
  try {
    if (!trimmed) {
      localStorage.removeItem(SERVER_URL_KEY)
      return null
    }
    const res = validateServerUrl(trimmed)
    if (!res.ok) throw new Error(`invalid-server-url:${res.reason}`)
    localStorage.setItem(SERVER_URL_KEY, res.url)
    return res.url
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('invalid-server-url:')) throw err
    return null
  }
}

/**
 * Returns the API base URL (ending in `/api`), or `null` when running on a
 * native Capacitor build with no server configured (offline-only mode).
 */
export function getApiBaseUrl(native: boolean = isNativeApp()): string | null {
  const custom = loadServerUrl()
  if (custom) return `${custom}/api`
  if (native) return null
  return '/api'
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
  const baseUrl = getApiBaseUrl()
  if (!baseUrl) {
    throw new ApiError(0, 'no-server')
  }
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 20_000)
  try {
    const res = await fetch(`${baseUrl}${path}`, {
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
