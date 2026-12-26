/**
 * Profile pictures (shared by both interfaces: relative imports only).
 *
 * - Mine is kept on the phone (works without an account) and mirrored to the server
 *   when signed in: a local change wins (`dirty`), else the server's version is adopted.
 * - Friends' pictures are fetched once per version (`avatar_version` of the friends list)
 *   and cached on the phone, so they show offline too.
 */
import { useEffect, useSyncExternalStore } from 'react'
import { ApiError, getApiBaseUrl } from './api'
import { apiDeleteAvatar, apiGetMe, apiPutAvatar, apiUserAvatar } from './api.account'

const MY_KEY = 'sdf_lift_my_avatar_v1'
const CACHE_KEY = 'sdf_lift_avatars_v1'

/** Side of the square picture sent to the server (px). */
export const AVATAR_SIZE = 256
const MAX_AVATAR_DATA_URL_LEN = 300_000
const SAFE_AVATAR_RE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/

/** Only accept small jpeg/png/webp base64 data URLs (blocks external URLs / SVGs / oversized strings). */
export function isSafeAvatarDataUrl(v: unknown): v is string {
  return typeof v === 'string' && v.length <= MAX_AVATAR_DATA_URL_LEN && SAFE_AVATAR_RE.test(v)
}

interface MyAvatar {
  image: string | null
  /** Server version this picture matches (null: never synced / no picture on the server). */
  version: number | null
  /** Changed on this phone and not sent yet. */
  dirty: boolean
}

type Cache = Record<string, { v: number; image: string | null }>

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage full: kept in memory for this session */
  }
}

const EMPTY: MyAvatar = { image: null, version: null, dirty: false }
function sanitizeMine(raw: MyAvatar): MyAvatar {
  return {
    image: isSafeAvatarDataUrl(raw?.image) ? raw.image : null,
    version: typeof raw?.version === 'number' ? raw.version : null,
    dirty: Boolean(raw?.dirty),
  }
}
function sanitizeCache(raw: Cache): Cache {
  const out: Cache = {}
  if (!raw || typeof raw !== 'object') return out
  for (const [k, v] of Object.entries(raw)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue
    if (v && typeof v.v === 'number') {
      out[k] = { v: v.v, image: isSafeAvatarDataUrl(v.image) ? v.image : null }
    }
  }
  return out
}
let mine: MyAvatar = sanitizeMine(read<MyAvatar>(MY_KEY, EMPTY))
let cache: Cache = sanitizeCache(read<Cache>(CACHE_KEY, {}))
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function setMine(next: MyAvatar) {
  mine = next
  write(MY_KEY, next)
  emit()
}

function setCached(username: string, v: number, image: string | null) {
  cache = { ...cache, [username]: { v, image } }
  write(CACHE_KEY, cache)
  emit()
}

// --- Mine ---

/** My profile picture (data URL), or null. */
export function useMyAvatar(): string | null {
  return useSyncExternalStore(subscribe, () => mine.image)
}

/** Sets (or removes, with null) my picture; sent to the server by useAvatarSync. */
export function setMyAvatar(image: string | null) {
  if (image !== null && !isSafeAvatarDataUrl(image)) return
  setMine({ image, version: null, dirty: true })
}

/** Forgets my picture without sending anything (erase all, other account). */
export function resetMyAvatar() {
  setMine(EMPTY)
}

/** Forgets everything (erase all). */
export function clearAvatars() {
  resetMyAvatar()
  cache = {}
  write(CACHE_KEY, cache)
  emit()
}

let syncing = false

/** One round: pushes a local change, else adopts the server's picture if it changed. */
export async function syncMyAvatar(username: string): Promise<void> {
  if (syncing) return
  syncing = true
  try {
    if (mine.dirty) {
      const sent = mine.image
      const me = sent ? await apiPutAvatar(sent) : await apiDeleteAvatar()
      // Changed again while sending: keep it dirty for the next round.
      if (mine.image === sent) setMine({ image: sent, version: me.avatar_version ?? null, dirty: false })
      return
    }
    const me = await apiGetMe()
    const server = me.avatar_version ?? null
    if (server === mine.version) return
    if (server === null) {
      setMine(EMPTY)
      return
    }
    const got = await apiUserAvatar(username)
    if (!mine.dirty && isSafeAvatarDataUrl(got.image)) {
      setMine({ image: got.image, version: got.version, dirty: false })
    }
  } catch {
    /* offline / server error: next round */
  } finally {
    syncing = false
  }
}

const RECHECK_MS = 5 * 60_000

/** Keeps my picture in line with the server while signed in (real data only). */
export function useAvatarSync(username: string | null, enabled: boolean) {
  const dirty = useSyncExternalStore(subscribe, () => mine.dirty)
  const active = enabled && username !== null && getApiBaseUrl() !== null

  useEffect(() => {
    if (!active || !username) return
    let last = 0
    const run = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return
      last = Date.now()
      void syncMyAvatar(username)
    }
    run()
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - last > RECHECK_MS) run()
    }
    const onOnline = () => run()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
    }
    // `dirty`: a new picture is sent right away.
  }, [active, username, dirty])
}

// --- Friends ---

const inFlight = new Map<string, Promise<void>>()

function fetchAvatar(username: string, version: number) {
  const key = `${username}:${version}`
  if (inFlight.has(key)) return
  const p = apiUserAvatar(username)
    .then((got) => {
      if (isSafeAvatarDataUrl(got.image)) setCached(username, got.version, got.image)
    })
    .catch((err: unknown) => {
      // 404: no picture (or no longer shared). Other errors: retried on the next render.
      if (err instanceof ApiError && err.status === 404) setCached(username, version, null)
    })
    .finally(() => window.setTimeout(() => inFlight.delete(key), 30_000))
  inFlight.set(key, p)
}

/**
 * Picture of a user given the `avatar_version` the server sent with them. The cached
 * picture is shown until the new version arrives; null version = no picture.
 */
export function useUserAvatar(username: string, version: number | null | undefined): string | null {
  const entry = useSyncExternalStore(subscribe, () => cache[username])
  const stale = version != null && (!entry || entry.v < version)
  useEffect(() => {
    if (stale && version != null) fetchAvatar(username, version)
  }, [stale, username, version])
  if (version === null) return null
  // undefined: older server without pictures.
  return entry?.image ?? null
}

// --- Picking a picture ---

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('unreadable-image'))
    }
    img.src = url
  })
}

/** Square crop (centered) of a photo, resized to AVATAR_SIZE, as a JPEG data URL. */
export async function imageFileToAvatar(file: Blob): Promise<string> {
  const img = await loadImage(file)
  const side = Math.min(img.naturalWidth, img.naturalHeight)
  if (!side) throw new Error('unreadable-image')
  const canvas = document.createElement('canvas')
  canvas.width = AVATAR_SIZE
  canvas.height = AVATAR_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no-canvas')
  ctx.imageSmoothingQuality = 'high'
  // Transparent PNGs get a dark background instead of black JPEG artifacts.
  ctx.fillStyle = '#141416'
  ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE)
  ctx.drawImage(
    img,
    (img.naturalWidth - side) / 2,
    (img.naturalHeight - side) / 2,
    side,
    side,
    0,
    0,
    AVATAR_SIZE,
    AVATAR_SIZE,
  )
  return canvas.toDataURL('image/jpeg', 0.85)
}
