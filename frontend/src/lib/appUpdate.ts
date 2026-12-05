/**
 * App updates published as GitHub Releases (tag `vX.Y.Z` + Android APK asset,
 * see .github/workflows/android.yml).
 *
 * Shared by both interfaces (Material in src/, classic in classic/src imports
 * this file directly), so it must stay free of `@/` aliases and of UI text.
 * State lives in its own localStorage key: auto-check preference, last result
 * and the last version we already notified about (one notification per version).
 */
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { Capacitor } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'

/** Injected by vite.config.ts (APP_VERSION env in CI, else package.json). */
declare const __APP_VERSION__: string

export const GITHUB_REPO = 'Gwen271gb/SDF-Lift'
export const RELEASES_PAGE_URL = `https://github.com/${GITHUB_REPO}/releases/latest`
const LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`

/** Automatic checks: at startup / when the app comes back, at most this often. */
export const AUTO_CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000
/** Startup checks are skipped if the last one is more recent than this. */
const STARTUP_MIN_GAP_MS = 60 * 60 * 1000

const STORAGE_KEY = 'sdf_lift_update_v1'

export interface ReleaseInfo {
  /** Normalized version, without the leading `v` (e.g. `0.1.2`). */
  version: string
  tag: string
  name: string
  /** Release page on GitHub. */
  htmlUrl: string
  /** Direct download of the Android APK asset, if the release has one. */
  apkUrl: string | null
  apkSizeBytes: number | null
  publishedAt: string
  notes: string
}

export type UpdateCheckStatus = 'idle' | 'checking' | 'error'

interface PersistedUpdateState {
  autoCheck: boolean
  lastCheckedAt: number | null
  latest: ReleaseInfo | null
  notifiedVersion: string | null
}

export interface AppUpdateSnapshot extends PersistedUpdateState {
  installedVersion: string
  status: UpdateCheckStatus
  error: string | null
  /** The latest release is newer than the installed version. */
  updateAvailable: boolean
  isNative: boolean
}

// ---------------------------------------------------------------- versions

/** `v1.2.3`, `1.2`, `1.2.3-beta` → [1, 2, 3]; null if not a version. */
export function parseVersion(raw: string): [number, number, number] | null {
  const m = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(raw.trim())
  if (!m) return null
  return [Number(m[1]), Number(m[2] ?? 0), Number(m[3] ?? 0)]
}

/** > 0 when `a` is newer than `b`. Unparsable versions compare as equal. */
export function compareVersions(a: string, b: string): number {
  const pa = parseVersion(a)
  const pb = parseVersion(b)
  if (!pa || !pb) return 0
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i]
  }
  return 0
}

export function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^v/i, '')
}

// ---------------------------------------------------------------- GitHub

interface GithubAsset {
  name: string
  browser_download_url: string
  size: number
}

interface GithubRelease {
  tag_name: string
  name: string | null
  html_url: string
  body: string | null
  published_at: string | null
  draft: boolean
  prerelease: boolean
  assets: GithubAsset[]
}

/** Pure mapping of the GitHub API payload (prefers a signed, non-debug APK). */
export function releaseFromGithub(payload: GithubRelease): ReleaseInfo {
  const apks = payload.assets.filter((a) => a.name.toLowerCase().endsWith('.apk'))
  const apk = apks.find((a) => !/debug/i.test(a.name)) ?? apks[0] ?? null
  return {
    version: normalizeVersion(payload.tag_name),
    tag: payload.tag_name,
    name: payload.name?.trim() || payload.tag_name,
    htmlUrl: payload.html_url,
    apkUrl: apk?.browser_download_url ?? null,
    apkSizeBytes: apk?.size ?? null,
    publishedAt: payload.published_at ?? '',
    notes: payload.body ?? '',
  }
}

export async function fetchLatestRelease(signal?: AbortSignal): Promise<ReleaseInfo> {
  const res = await fetch(LATEST_RELEASE_API, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store',
    signal,
  })
  if (res.status === 404) throw new Error('no-release')
  if (res.status === 403 || res.status === 429) throw new Error('rate-limited')
  if (!res.ok) throw new Error(`http-${res.status}`)
  return releaseFromGithub((await res.json()) as GithubRelease)
}

// ---------------------------------------------------------------- store

function readPersisted(): PersistedUpdateState {
  const fallback: PersistedUpdateState = {
    autoCheck: true,
    lastCheckedAt: null,
    latest: null,
    notifiedVersion: null,
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<PersistedUpdateState>
    return {
      autoCheck: parsed.autoCheck !== false,
      lastCheckedAt: typeof parsed.lastCheckedAt === 'number' ? parsed.lastCheckedAt : null,
      latest: parsed.latest ?? null,
      notifiedVersion: parsed.notifiedVersion ?? null,
    }
  } catch {
    return fallback
  }
}

const isNative = Capacitor.isNativePlatform()
let persisted = readPersisted()
let installedVersion = normalizeVersion(__APP_VERSION__)
let status: UpdateCheckStatus = 'idle'
let error: string | null = null
let snapshot = buildSnapshot()
const listeners = new Set<() => void>()
let inFlight: Promise<ReleaseInfo | null> | null = null

function buildSnapshot(): AppUpdateSnapshot {
  return {
    ...persisted,
    installedVersion,
    status,
    error,
    isNative,
    updateAvailable:
      persisted.latest !== null && compareVersions(persisted.latest.version, installedVersion) > 0,
  }
}

function emit() {
  snapshot = buildSnapshot()
  listeners.forEach((l) => l())
}

function persist(patch: Partial<PersistedUpdateState>) {
  persisted = { ...persisted, ...patch }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted))
  } catch {
    // Storage full / private mode: keep the in-memory state.
  }
  emit()
}

// The native app knows its real versionName (set from the release tag by CI).
if (isNative) {
  CapacitorApp.getInfo()
    .then((info) => {
      if (info.version && parseVersion(info.version)) {
        installedVersion = normalizeVersion(info.version)
        emit()
      }
    })
    .catch(() => undefined)
}

export function getAppUpdateSnapshot(): AppUpdateSnapshot {
  return snapshot
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useAppUpdate(): AppUpdateSnapshot {
  return useSyncExternalStore(subscribe, getAppUpdateSnapshot, getAppUpdateSnapshot)
}

export function setAutoUpdateCheck(enabled: boolean) {
  persist({ autoCheck: enabled })
}

/** Queries GitHub (deduplicated while a request is running). */
export function checkForUpdates(): Promise<ReleaseInfo | null> {
  if (inFlight) return inFlight
  status = 'checking'
  error = null
  emit()
  inFlight = fetchLatestRelease()
    .then((latest) => {
      status = 'idle'
      persist({ latest, lastCheckedAt: Date.now() })
      return latest
    })
    .catch((e: unknown) => {
      status = 'error'
      error = e instanceof Error ? e.message : 'unknown'
      emit()
      return null
    })
    .finally(() => {
      inFlight = null
    })
  return inFlight
}

/**
 * Opens the download of the new version. On Android, navigating the WebView
 * to an external URL hands it to the system browser, which downloads the APK
 * and offers to install it over the current app.
 */
export function openUpdateDownload(release: ReleaseInfo | null = snapshot.latest) {
  const url = (isNative ? release?.apkUrl : null) ?? release?.htmlUrl ?? RELEASES_PAGE_URL
  if (isNative) {
    window.location.href = url
  } else {
    window.open(url, '_blank', 'noopener,noreferrer')
  }
}

export function openReleasePage(release: ReleaseInfo | null = snapshot.latest) {
  const url = release?.htmlUrl ?? RELEASES_PAGE_URL
  if (isNative) window.location.href = url
  else window.open(url, '_blank', 'noopener,noreferrer')
}

/**
 * Background checks (Android app only: the web version is updated by the
 * server through the service worker). At startup, when the app returns to the
 * foreground and every 12 h; `onNewVersion` fires once per new version.
 */
export function useAutoUpdateCheck(onNewVersion: (release: ReleaseInfo) => void) {
  const callbackRef = useRef(onNewVersion)
  useEffect(() => {
    callbackRef.current = onNewVersion
  })

  useEffect(() => {
    if (!isNative) return
    let cancelled = false

    const run = async (minGapMs: number) => {
      if (!persisted.autoCheck) return
      const last = persisted.lastCheckedAt ?? 0
      if (Date.now() - last >= minGapMs) await checkForUpdates()
      if (cancelled) return
      const s = snapshot
      if (s.updateAvailable && s.latest && s.notifiedVersion !== s.latest.version) {
        persist({ notifiedVersion: s.latest.version })
        callbackRef.current(s.latest)
      }
    }

    const startup = window.setTimeout(() => void run(STARTUP_MIN_GAP_MS), 4000)
    const timer = window.setInterval(() => void run(AUTO_CHECK_INTERVAL_MS), 30 * 60 * 1000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void run(AUTO_CHECK_INTERVAL_MS)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      window.clearTimeout(startup)
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
}

/** "il y a 25 min" / "25 min ago". */
export function formatTimeAgo(timestampMs: number, locale: string, nowMs = Date.now()): string {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' })
  const sec = Math.round((timestampMs - nowMs) / 1000)
  const abs = Math.abs(sec)
  if (abs < 60) return locale.startsWith('fr') ? 'à l’instant' : 'just now'
  if (abs < 3600) return rtf.format(Math.round(sec / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(sec / 3600), 'hour')
  return rtf.format(Math.round(sec / 86400), 'day')
}
