import { isTabOutdated } from './otherTab'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ApiError,
  apiPull,
  apiPush,
  getApiBaseUrl,
  isServerKeyChanged,
  type AuthState,
} from './api'
import {
  chunkDocs,
  clearSyncMeta,
  computePush,
  emptyMeta,
  isSnapshotEmpty,
  loadSyncMeta,
  saveSyncMeta,
  type SyncDocWire,
  type SyncMeta,
  type SyncSnapshot,
} from './sync'

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'offline' | 'error'

interface Options {
  auth: AuthState | null
  /** Sync runs only when true (logged in AND real data mode). */
  enabled: boolean
  /** Memoised snapshot of synced fields; a new identity schedules a debounced sync. */
  snapshot: SyncSnapshot
  getSnapshot: () => SyncSnapshot
  /** Applies pulled docs to app state synchronously; returns the new hashes. */
  applyRemote: (docs: SyncDocWire[], meta: SyncMeta, preferLocal: boolean) => Record<string, string>
  /** 'key-changed': the server key was changed, every session is revoked. */
  onUnauthorized: (reason: 'expired' | 'key-changed') => void
}

const DEBOUNCE_MS = 3000
const POLL_MS = 60_000

export function useSyncEngine(opts: Options) {
  const { auth, enabled, snapshot } = opts
  const [status, setStatus] = useState<SyncStatus>('off')
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(
    () => loadSyncMeta().lastSyncedAt,
  )
  const optsRef = useRef(opts)
  optsRef.current = opts
  const metaRef = useRef<SyncMeta>(loadSyncMeta())
  const runningRef = useRef(false)
  const pendingRef = useRef(false)

  const run = useCallback(async (): Promise<boolean> => {
    const { auth: a, enabled: on, getSnapshot, applyRemote, onUnauthorized } = optsRef.current
    if (!a || !on) return false
    if (!getApiBaseUrl()) {
      setStatus('off')
      return false
    }
    if (runningRef.current) {
      pendingRef.current = true
      return false
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setStatus('offline')
      return false
    }
    if (isTabOutdated()) return false
    runningRef.current = true
    setStatus('syncing')
    try {
      let meta =
        metaRef.current.username === a.username ? metaRef.current : emptyMeta(a.username)
      const commit = (next: SyncMeta) => {
        meta = next
        metaRef.current = next
        saveSyncMeta(next)
      }

      // First sync of this account on this device with data already on the phone:
      // the phone wins over the server (see applyPull). An empty phone takes everything.
      const firstSync = meta.lastSyncedAt === null && meta.lastServerTime === 0
      const preferLocal = firstSync && !isSnapshotEmpty(getSnapshot())
      const pull = await apiPull(a.token, meta.lastServerTime)
      commit({
        ...meta,
        hashes: applyRemote(pull.docs, meta, preferLocal),
        lastServerTime: pull.server_time,
      })

      const plan = computePush(getSnapshot(), meta, Date.now())
      let needRepull = false
      for (const chunk of chunkDocs(plan.docs)) {
        const res = await apiPush(a.token, chunk)
        const hashes = { ...meta.hashes }
        const sent = new Set(chunk.map((d) => `${d.kind}:${d.id}`))
        for (const r of res.rejected) {
          const key = `${r.kind}:${r.id}`
          sent.delete(key)
          // "quota" (account full) or unknown reason: keep the old hash, so the local
          // version stays pending (never replaced by the server's) and is retried later.
          if (r.reason !== 'stale') continue
          // Server has a newer version: forget our hash so the re-pull takes the remote one.
          delete hashes[key]
          needRepull = true
        }
        for (const key of sent) {
          const h = plan.hashUpdates[key]
          if (h === null || h === undefined) delete hashes[key]
          else hashes[key] = h
        }
        commit({ ...meta, hashes })
      }
      if (needRepull) {
        const again = await apiPull(a.token, 0)
        commit({
          ...meta,
          hashes: applyRemote(again.docs, meta, false),
          lastServerTime: again.server_time,
        })
      }

      const now = Date.now()
      commit({ ...meta, lastSyncedAt: now })
      setLastSyncedAt(now)
      setStatus('idle')
      return true
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onUnauthorized(isServerKeyChanged(err) ? 'key-changed' : 'expired')
        setStatus('off')
      } else if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setStatus('offline')
      } else if (err instanceof TypeError || (err instanceof DOMException && err.name === 'AbortError')) {
        setStatus('offline') // network unreachable / timeout
      } else {
        setStatus('error')
      }
      return false
    } finally {
      runningRef.current = false
      if (pendingRef.current) {
        pendingRef.current = false
        window.setTimeout(() => void run(), 500)
      }
    }
  }, [])

  const active = enabled && auth !== null && getApiBaseUrl() !== null
  const username = auth?.username ?? null

  // Triggers: start, back online, back to foreground, every 60 s while visible.
  useEffect(() => {
    if (!active) {
      setStatus('off')
      return
    }
    void run()
    const onOnline = () => void run()
    const onOffline = () => setStatus('offline')
    const onVisible = () => {
      if (document.visibilityState === 'visible') void run()
    }
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void run()
    }, POLL_MS)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [active, username, run])

  // Debounced push after local changes.
  const firstSnapshot = useRef(snapshot)
  useEffect(() => {
    if (!active || snapshot === firstSnapshot.current) return
    const timer = window.setTimeout(() => void run(), DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [snapshot, active, run])

  const syncNow = useCallback(() => run(), [run])

  const reset = useCallback(() => {
    metaRef.current = emptyMeta()
    clearSyncMeta()
    setLastSyncedAt(null)
  }, [])

  return { status: active ? status : ('off' as SyncStatus), lastSyncedAt, syncNow, reset }
}

