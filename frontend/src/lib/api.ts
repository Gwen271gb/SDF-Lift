import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { getSecret, removeSecret, setSecret } from './secretStore'
import type { SyncDocWire } from './sync'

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
  /** Seconds to wait before trying again (Retry-After of a 429), when the server sent it. */
  retryAfter: number | null
  constructor(status: number, message: string, retryAfter: number | null = null) {
    super(message)
    this.status = status
    this.retryAfter = retryAfter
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
  // LAN names: "raspberrypi", "tarte.local", "nas.lan", "pi.home.arpa"…
  if (/^[a-z0-9-]+$/.test(host) || /\.(local|lan|home|internal|home\.arpa)$/.test(host)) return true
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (!match) return false
  const octets = match.slice(1).map(Number)
  if (octets.some((n) => n < 0 || n > 255)) return false
  const [a, b] = octets
  if (a === 127) return true
  if (a === 10) return true
  if (a === 192 && b === 168) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 100 && b >= 64 && b <= 127) return true // CGNAT range used by Tailscale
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

/**
 * Accepts what people type: "192.168.1.50:8088" or "lift.example.com" get a scheme
 * (http:// for LAN addresses, https:// otherwise). Returns the input unchanged if it
 * already has one.
 */
export function withScheme(raw: string): string {
  const s = raw.trim()
  if (!s || /^[a-z][a-z0-9+.-]*:\/\//i.test(s)) return s
  const http = validateServerUrl(`http://${s}`)
  return http.ok ? `http://${s}` : `https://${s}`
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
    const raw = getSecret(AUTH_KEY)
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
    setSecret(AUTH_KEY, JSON.stringify(auth))
  } catch {
    // ignore quota errors
  }
}

export function clearAuth(): void {
  try {
    removeSecret(AUTH_KEY)
  } catch {
    // ignore
  }
}

// --- Server key (asked before sign-in; bound to the server it was validated on) ---

const SERVER_KEY_STORAGE = 'sdf_lift_server_key_v1'
/** Detail returned by the API when SERVER_KEY changed: every token is revoked. */
export const SERVER_KEY_CHANGED = 'server_key_changed'

/** Identifies the current server ('' = same origin, i.e. the web app served by the Pi). */
function currentServerId(): string {
  return loadServerUrl() ?? ''
}

export function loadServerKey(): string | null {
  try {
    const raw = getSecret(SERVER_KEY_STORAGE)
    if (!raw) return null
    const v = JSON.parse(raw) as { server?: unknown; key?: unknown }
    if (typeof v.key === 'string' && v.key && v.server === currentServerId()) return v.key
  } catch {
    // ignore
  }
  return null
}

export function saveServerKey(key: string): void {
  try {
    setSecret(
      SERVER_KEY_STORAGE,
      JSON.stringify({ server: currentServerId(), key: key.trim() }),
    )
  } catch {
    // ignore quota errors
  }
}

export function clearServerKey(): void {
  try {
    removeSecret(SERVER_KEY_STORAGE)
  } catch {
    // ignore
  }
}

/** Detail returned when an admin suspended the account. */
export const ACCOUNT_DISABLED = 'account_disabled'

export function isAccountDisabled(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 401 || err.status === 403) && err.message === ACCOUNT_DISABLED
}

export function isServerKeyChanged(err: unknown): boolean {
  return err instanceof ApiError && err.status === 401 && err.message === SERVER_KEY_CHANGED
}

// --- Transport ---

const TIMEOUT_MS = 20_000

interface HttpResult {
  status: number
  data: unknown
  retryAfter: number | null
}

function parseRetryAfter(value: string | null | undefined): number | null {
  const seconds = Number(value)
  return value && Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : null
}

function parseMaybeJson(data: unknown): unknown {
  if (typeof data !== 'string' || !data) return data
  try {
    return JSON.parse(data)
  } catch {
    return data
  }
}

/**
 * In the Android app, requests go through the native HTTP stack (CapacitorHttp): the
 * WebView origin is https://localhost and would block a plain-http LAN server as mixed
 * content. Network failures are rethrown as TypeError, like fetch does.
 */
async function send(
  url: string,
  method: string,
  headers: Record<string, string>,
  body: unknown,
): Promise<HttpResult> {
  if (isNativeApp()) {
    const hasSecretHeader = Boolean(
      headers.Authorization || headers['X-Server-Key'] || headers['X-Admin-Token'],
    )
    let res: { status: number; data: unknown; headers?: Record<string, string> }
    try {
      res = await CapacitorHttp.request({
        url,
        method,
        headers,
        data: body,
        connectTimeout: 10_000,
        readTimeout: TIMEOUT_MS,
        disableRedirects: hasSecretHeader,
      })
    } catch (err) {
      throw new TypeError(err instanceof Error ? err.message : 'network-error')
    }
    const retryHeader = Object.entries(res.headers ?? {}).find(([k]) => k.toLowerCase() === 'retry-after')?.[1]
    return { status: res.status, data: parseMaybeJson(res.data), retryAfter: parseRetryAfter(retryHeader) }
  }
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
    const text = res.status === 204 ? '' : await res.text()
    return {
      status: res.status,
      data: text ? parseMaybeJson(text) : undefined,
      retryAfter: parseRetryAfter(res.headers.get('retry-after')),
    }
  } finally {
    window.clearTimeout(timer)
  }
}

export interface ApiRequestInit {
  method?: string
  body?: unknown
  token?: string
  /** Sends the X-Server-Key header (stored key by default). */
  serverKey?: string | null
  /** Overrides the configured server (used to test an address before saving it). */
  baseUrl?: string
  /** Extra request headers (e.g. X-Admin-Token). */
  headers?: Record<string, string>
}

export async function apiRequest<T>(path: string, init: ApiRequestInit = {}): Promise<T> {
  const baseUrl = init.baseUrl ?? getApiBaseUrl()
  if (!baseUrl) {
    throw new ApiError(0, 'no-server')
  }
  const headers: Record<string, string> = {}
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'
  if (init.token) headers.Authorization = `Bearer ${init.token}`
  if (init.serverKey) headers['X-Server-Key'] = init.serverKey
  if (init.headers) Object.assign(headers, init.headers)
  const res = await send(`${baseUrl}${path}`, init.method ?? 'GET', headers, init.body)
  if (res.status < 200 || res.status >= 300) {
    const detail =
      res.data && typeof res.data === 'object' && typeof (res.data as { detail?: unknown }).detail === 'string'
        ? (res.data as { detail: string }).detail
        : ''
    throw new ApiError(res.status, detail || `HTTP ${res.status}`, res.retryAfter)
  }
  return res.data as T
}

const request = apiRequest

export interface ServerInfo {
  app: string
  api_version: number
}

/** Checks that `serverUrl` ('' = this page's server) answers as a Motion server. */
export async function apiServerInfo(serverUrl: string): Promise<ServerInfo> {
  const info = await request<ServerInfo>('/server/info', {
    baseUrl: serverUrl ? `${serverUrl}/api` : '/api',
  })
  if (!info || typeof info !== 'object' || info.app !== 'motion') {
    throw new ApiError(0, 'not-motion')
  }
  return info
}

/** Resolves if the key is right (204); ApiError 403 if wrong, 429 if too many attempts. */
export async function apiUnlock(key: string): Promise<void> {
  await request<void>('/server/unlock', { method: 'POST', serverKey: key.trim() })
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
    serverKey: loadServerKey(),
  })
  return toAuth(username, t)
}

export async function apiRegister(username: string, password: string): Promise<AuthState> {
  const t = await request<TokenOut>('/auth/register', {
    method: 'POST',
    body: { username: username.trim(), password },
    serverKey: loadServerKey(),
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
