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
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'

/** Native in-app updater (android/.../AppUpdaterPlugin.java). */
interface AppUpdaterPlugin {
  canInstall(): Promise<{ allowed: boolean }>
  requestInstallPermission(): Promise<{ allowed: boolean }>
  download(options: { url: string; version: string }): Promise<{ version: string }>
  install(options: { version: string; whenHidden?: boolean }): Promise<void>
  setHold(options: { hold: boolean }): Promise<void>
  addListener(
    event: 'downloadProgress',
    listener: (p: { received: number; total: number }) => void,
  ): Promise<PluginListenerHandle>
  addListener(event: 'installFailed', listener: (e: { message: string }) => void): Promise<PluginListenerHandle>
}

const updater = registerPlugin<AppUpdaterPlugin>('AppUpdater')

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
  /** Android: download new versions and install them when the app is left. */
  autoInstall: boolean
  lastCheckedAt: number | null
  latest: ReleaseInfo | null
  notifiedVersion: string | null
  /** Version that ran last time (to say "updated to X" once). */
  lastRunVersion: string | null
}

/**
 * In-app install of the new APK:
 * downloading → ready (installs when the app is left) or installing (now).
 */
export type InstallPhase = 'idle' | 'downloading' | 'ready' | 'installing' | 'error'

export interface InstallState {
  phase: InstallPhase
  version: string | null
  /** 0..1 while downloading, null if the size is unknown. */
  progress: number | null
  error: string | null
}

export interface AppUpdateSnapshot extends PersistedUpdateState {
  installedVersion: string
  status: UpdateCheckStatus
  error: string | null
  install: InstallState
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

const GITHUB_RELEASES_PREFIX = `https://github.com/${GITHUB_REPO}/releases/`
const GITHUB_DOWNLOAD_PREFIX = `https://github.com/${GITHUB_REPO}/releases/download/`

/** Only accept release page URLs belonging to this app's GitHub repository. */
export function isTrustedReleaseUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false
  try {
    const u = new URL(raw)
    return (
      u.protocol === 'https:' &&
      u.hostname.toLowerCase() === 'github.com' &&
      !u.username &&
      !u.password &&
      u.href.startsWith(GITHUB_RELEASES_PREFIX) &&
      !u.pathname.includes('..')
    )
  } catch {
    return false
  }
}

/** Only accept APK download URLs under this app's GitHub Releases download path. */
export function isTrustedApkUrl(raw: unknown): raw is string {
  if (!isTrustedReleaseUrl(raw)) return false
  return raw.startsWith(GITHUB_DOWNLOAD_PREFIX)
}

/** Pure mapping of the GitHub API payload (prefers a signed, non-debug APK). */
export function releaseFromGithub(payload: GithubRelease): ReleaseInfo {
  const apks = payload.assets.filter(
    (a) => a.name.toLowerCase().endsWith('.apk') && isTrustedApkUrl(a.browser_download_url),
  )
  const apk = apks.find((a) => !/debug/i.test(a.name)) ?? apks[0] ?? null
  return {
    version: normalizeVersion(payload.tag_name),
    tag: payload.tag_name,
    name: payload.name?.trim() || payload.tag_name,
    htmlUrl: isTrustedReleaseUrl(payload.html_url) ? payload.html_url : RELEASES_PAGE_URL,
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
    autoInstall: true,
    lastCheckedAt: null,
    latest: null,
    notifiedVersion: null,
    lastRunVersion: null,
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<PersistedUpdateState>
    const rawLatest = parsed.latest ?? null
    const latest: ReleaseInfo | null = rawLatest
      ? {
          ...rawLatest,
          htmlUrl: isTrustedReleaseUrl(rawLatest.htmlUrl) ? rawLatest.htmlUrl : RELEASES_PAGE_URL,
          apkUrl: isTrustedApkUrl(rawLatest.apkUrl) ? rawLatest.apkUrl : null,
        }
      : null
    return {
      autoCheck: parsed.autoCheck !== false,
      autoInstall: parsed.autoInstall !== false,
      lastCheckedAt: typeof parsed.lastCheckedAt === 'number' ? parsed.lastCheckedAt : null,
      latest,
      notifiedVersion: parsed.notifiedVersion ?? null,
      lastRunVersion: parsed.lastRunVersion ?? null,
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
let install: InstallState = { phase: 'idle', version: null, progress: null, error: null }
let snapshot = buildSnapshot()
const listeners = new Set<() => void>()
let inFlight: Promise<ReleaseInfo | null> | null = null

function buildSnapshot(): AppUpdateSnapshot {
  return {
    ...persisted,
    installedVersion,
    status,
    error,
    install,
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

export function setAutoInstall(enabled: boolean) {
  persist({ autoInstall: enabled })
}

function setInstall(patch: Partial<InstallState>) {
  install = { ...install, ...patch }
  emit()
}

let downloading: Promise<boolean> | null = null
let downloadedVersion: string | null = null

if (isNative) {
  void updater
    .addListener('downloadProgress', ({ received, total }) => {
      if (install.phase === 'downloading') setInstall({ progress: total > 0 ? Math.min(1, received / total) : null })
    })
    .catch(() => undefined)
  void updater
    .addListener('installFailed', ({ message }) => setInstall({ phase: 'error', error: message }))
    .catch(() => undefined)
}

function errorCode(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e && typeof e.message === 'string') return e.message
  return 'unknown'
}

/** Downloads the APK of `release` inside the app (deduplicated). */
function downloadRelease(release: ReleaseInfo): Promise<boolean> {
  if (downloadedVersion === release.version) return Promise.resolve(true)
  if (downloading && install.version === release.version) return downloading
  if (!release.apkUrl || !isTrustedApkUrl(release.apkUrl)) {
    setInstall({ phase: 'error', version: release.version, error: 'no-apk' })
    return Promise.resolve(false)
  }
  setInstall({ phase: 'downloading', version: release.version, progress: 0, error: null })
  downloading = updater
    .download({ url: release.apkUrl, version: release.version })
    .then(() => {
      downloadedVersion = release.version
      return true
    })
    .catch((e: unknown) => {
      setInstall({ phase: 'error', error: errorCode(e) })
      return false
    })
    .finally(() => {
      downloading = null
    })
  return downloading
}

/**
 * Android: downloads the new version and installs it over the app right away
 * (the app closes for a few seconds; Android may ask to confirm). The first
 * time, Android asks to allow Motion to install apps.
 * Web: opens the release page.
 */
export async function installUpdateNow(release: ReleaseInfo | null = snapshot.latest): Promise<void> {
  if (!isNative || !release) {
    openReleasePage(release)
    return
  }
  try {
    let { allowed } = await updater.canInstall()
    if (!allowed) ({ allowed } = await updater.requestInstallPermission())
    if (!allowed) {
      setInstall({ phase: 'error', version: release.version, error: 'permission-denied' })
      return
    }
    if (!(await downloadRelease(release))) return
    setInstall({ phase: 'installing', progress: null, error: null })
    await updater.install({ version: release.version })
  } catch (e) {
    setInstall({ phase: 'error', version: release.version, error: errorCode(e) })
  }
}

/** @deprecated name kept for callers: same as {@link installUpdateNow}. */
export const openUpdateDownload = installUpdateNow

/**
 * Automatic update: downloads in the background, then Android installs it the
 * next time the app is left (never during a workout, see {@link setInstallHold}).
 * Returns false when it cannot (turned off, or install permission not granted yet).
 */
async function prepareAutoInstall(release: ReleaseInfo): Promise<boolean> {
  if (!isNative || !persisted.autoInstall || !release.apkUrl) return false
  if (install.phase === 'installing') return true
  try {
    // Queued again on every check: the native side forgets it once it tried.
    const { allowed } = await updater.canInstall()
    if (!allowed) return false
    if (!(await downloadRelease(release))) return false
    await updater.install({ version: release.version, whenHidden: true })
    setInstall({ phase: 'ready', progress: null, error: null })
    return true
  } catch (e) {
    setInstall({ phase: 'error', version: release.version, error: errorCode(e) })
    return false
  }
}

/** A running workout must not be cut by an update installing in the background. */
export function setInstallHold(hold: boolean) {
  if (isNative) void updater.setHold({ hold }).catch(() => undefined)
}

/** Holds background installs while `hold` is true (e.g. a workout is running). */
export function useInstallHold(hold: boolean) {
  useEffect(() => {
    setInstallHold(hold)
  }, [hold])
}

export function openReleasePage(release: ReleaseInfo | null = snapshot.latest) {
  const url = release && isTrustedReleaseUrl(release.htmlUrl) ? release.htmlUrl : RELEASES_PAGE_URL
  if (isNative) window.location.href = url
  else window.open(url, '_blank', 'noopener,noreferrer')
}

export interface AutoUpdateHandlers {
  /**
   * Once per new version. `autoInstalling`: already downloaded, Android will
   * install it when the app is left.
   */
  onNewVersion: (release: ReleaseInfo, autoInstalling: boolean) => void
  /** The app runs a newer version than last time (once). */
  onUpdated?: (version: string) => void
}

/**
 * Background checks (Android app only: the web version is updated by the
 * server through the service worker). At startup, when the app returns to the
 * foreground and every 12 h. With auto-install on, a new version is downloaded
 * and installed the next time the app is left.
 */
export function useAutoUpdateCheck(handlers: AutoUpdateHandlers) {
  const callbackRef = useRef(handlers)
  useEffect(() => {
    callbackRef.current = handlers
  })

  useEffect(() => {
    if (!isNative) return
    let cancelled = false

    // Says "updated to X" once, when the native version is known.
    const announce = window.setTimeout(() => {
      const prev = persisted.lastRunVersion
      if (prev !== installedVersion) {
        persist({ lastRunVersion: installedVersion })
        if (prev && compareVersions(installedVersion, prev) > 0) callbackRef.current.onUpdated?.(installedVersion)
      }
    }, 1500)

    const run = async (minGapMs: number) => {
      if (!persisted.autoCheck) return
      const last = persisted.lastCheckedAt ?? 0
      if (Date.now() - last >= minGapMs) await checkForUpdates()
      if (cancelled) return
      const s = snapshot
      if (!s.updateAvailable || !s.latest) return
      const release = s.latest
      const autoInstalling = await prepareAutoInstall(release)
      if (cancelled) return
      if (snapshot.notifiedVersion !== release.version) {
        persist({ notifiedVersion: release.version })
        callbackRef.current.onNewVersion(release, autoInstalling)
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
      window.clearTimeout(announce)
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
