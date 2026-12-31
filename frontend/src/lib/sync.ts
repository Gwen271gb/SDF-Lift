/**
 * Pure sync logic (no network, no React): maps local app data <-> server docs,
 * computes what to push (changed hashes + tombstones) and applies pulled docs.
 */
import { isTabOutdated } from './otherTab'
import type {
  AppSettings,
  BodyweightEntry,
  ExerciseDefinition,
  LoggedWorkout,
  PinnedGraphConfig,
  ProgramFolder,
  WorkoutTemplate,
} from '../types/workout'
import {
  finiteNumber,
  isObj,
  sanitizeBodyweightLog,
  sanitizeCustomExercise,
  sanitizeNumberRecord,
  sanitizePinnedGraphs,
  sanitizeProgram,
  sanitizeSettingsPatch,
  sanitizeStringRecord,
  sanitizeTemplate,
  sanitizeWorkoutLog,
} from './syncSanitize'

export type SyncKind =
  | 'workout_log'
  | 'template'
  | 'program'
  | 'custom_exercise'
  | 'settings'

export interface SyncDocWire {
  kind: SyncKind
  id: string
  updated_at: number
  deleted: boolean
  data: Record<string, unknown> | null
}

export interface SyncSnapshot {
  logs: LoggedWorkout[]
  templates: WorkoutTemplate[]
  programFolders: ProgramFolder[]
  customExercises: ExerciseDefinition[]
  settings: AppSettings
  bodyweightKg: number
  bodyweightLog: BodyweightEntry[]
  pinnedGraphs: PinnedGraphConfig[]
  manual1RMs: Record<string, number>
  exerciseNotes: Record<string, string>
}

export interface SyncMeta {
  username: string | null
  lastServerTime: number
  lastSyncedAt: number | null
  /** "kind:id" -> hash of the doc data as last known to be in sync with the server. */
  hashes: Record<string, string>
}

export const MAX_BATCH = 500
/** JSON characters per push (the server refuses request bodies over 32 MB). */
export const MAX_BATCH_CHARS = 8 * 1024 * 1024
export const SETTINGS_DOC_ID = 'settings'
const META_KEY = 'sdf_lift_sync_v1'

export function emptyMeta(username: string | null = null): SyncMeta {
  return { username, lastServerTime: 0, lastSyncedAt: null, hashes: {} }
}

export function loadSyncMeta(): SyncMeta {
  try {
    const raw = localStorage.getItem(META_KEY)
    if (raw) {
      const m = JSON.parse(raw) as Partial<SyncMeta>
      if (m.hashes && typeof m.hashes === 'object') {
        return {
          username: typeof m.username === 'string' ? m.username : null,
          lastServerTime: typeof m.lastServerTime === 'number' ? m.lastServerTime : 0,
          lastSyncedAt: typeof m.lastSyncedAt === 'number' ? m.lastSyncedAt : null,
          hashes: m.hashes,
        }
      }
    }
  } catch {
    // ignore
  }
  return emptyMeta()
}

export function saveSyncMeta(meta: SyncMeta): void {
  if (isTabOutdated()) return // its workouts are not saved either
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta))
  } catch {
    // ignore quota errors
  }
}

export function clearSyncMeta(): void {
  try {
    localStorage.removeItem(META_KEY)
  } catch {
    // ignore
  }
}

export const docKey = (kind: SyncKind, id: string) => `${kind}:${id}`

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value) ?? 'null'
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => stableStringify(v === undefined ? null : v)).join(',')}]`
  }
  const obj = value as Record<string, unknown>
  const parts: string[] = []
  for (const k of Object.keys(obj).sort()) {
    if (obj[k] === undefined) continue
    parts.push(`${JSON.stringify(k)}:${stableStringify(obj[k])}`)
  }
  return `{${parts.join(',')}}`
}

/** cyrb53: fast non-cryptographic 53-bit string hash. */
export function hashData(data: unknown): string {
  const s = stableStringify(data)
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

const localHashes = new WeakMap<object, string>()

/**
 * Hash of a local doc, computed once per object: entities of the app state are never
 * mutated, and a sync runs every minute over the whole history. (The settings doc is
 * rebuilt each time, so it is always hashed again.)
 */
function localHash(data: object): string {
  let h = localHashes.get(data)
  if (h === undefined) {
    h = hashData(data)
    localHashes.set(data, h)
  }
  return h
}

interface LocalDoc {
  kind: SyncKind
  id: string
  data: Record<string, unknown>
}

/** Local state -> one doc per entity, plus one `settings` doc for user-level fields. */
export function buildLocalDocs(snap: SyncSnapshot): Map<string, LocalDoc> {
  const out = new Map<string, LocalDoc>()
  const add = (kind: SyncKind, id: string, data: object) =>
    out.set(docKey(kind, id), { kind, id, data: data as Record<string, unknown> })
  for (const l of snap.logs) add('workout_log', l.id, l)
  for (const t of snap.templates) add('template', t.id, t)
  for (const p of snap.programFolders) add('program', p.id, p)
  for (const c of snap.customExercises) add('custom_exercise', c.id, c)
  add('settings', SETTINGS_DOC_ID, {
    settings: snap.settings,
    bodyweightKg: snap.bodyweightKg,
    bodyweightLog: snap.bodyweightLog,
    pinnedGraphs: snap.pinnedGraphs,
    manual1RMs: snap.manual1RMs,
    exerciseNotes: snap.exerciseNotes,
    templateOrder: snap.templates.map((t) => t.id),
    programOrder: snap.programFolders.map((p) => p.id),
  })
  return out
}

export interface PushPlan {
  docs: SyncDocWire[]
  /** key -> hash to record once accepted (null = forget the key, tombstone sent). */
  hashUpdates: Record<string, string | null>
}

/** Docs whose hash changed since last sync + tombstones for ids that disappeared. */
export function computePush(snap: SyncSnapshot, meta: SyncMeta, now: number): PushPlan {
  const docs: SyncDocWire[] = []
  const hashUpdates: Record<string, string | null> = {}
  const local = buildLocalDocs(snap)
  for (const [key, d] of local) {
    const h = localHash(d.data)
    if (meta.hashes[key] !== h) {
      docs.push({ kind: d.kind, id: d.id, updated_at: now, deleted: false, data: d.data })
      hashUpdates[key] = h
    }
  }
  for (const key of Object.keys(meta.hashes)) {
    if (local.has(key)) continue
    const i = key.indexOf(':')
    docs.push({
      kind: key.slice(0, i) as SyncKind,
      id: key.slice(i + 1),
      updated_at: now,
      deleted: true,
      data: null,
    })
    hashUpdates[key] = null
  }
  return { docs, hashUpdates }
}

/** Batches of at most `size` docs and about `maxChars` JSON characters (a bigger doc goes alone). */
export function chunkDocs<T>(docs: T[], size = MAX_BATCH, maxChars = MAX_BATCH_CHARS): T[][] {
  const chunks: T[][] = []
  let current: T[] = []
  let chars = 0
  for (const doc of docs) {
    const n = JSON.stringify(doc)?.length ?? 0
    if (current.length > 0 && (current.length >= size || chars + n > maxChars)) {
      chunks.push(current)
      current = []
      chars = 0
    }
    current.push(doc)
    chars += n
  }
  if (current.length > 0) chunks.push(current)
  return chunks
}

export interface ApplyResult {
  snapshot: SyncSnapshot
  hashes: Record<string, string>
  changed: boolean
}

function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  const idx = list.findIndex((x) => x.id === item.id)
  if (idx < 0) return [...list, item]
  const copy = [...list]
  copy[idx] = item
  return copy
}

function orderBy<T extends { id: string }>(list: T[], order: unknown): T[] {
  if (!Array.isArray(order)) return list
  const rank = new Map<string, number>()
  order.forEach((id, i) => typeof id === 'string' && rank.set(id, i))
  return [...list]
    .map((item, i) => ({ item, i }))
    .sort((a, b) => {
      const ra = rank.get(a.item.id) ?? Number.MAX_SAFE_INTEGER
      const rb = rank.get(b.item.id) ?? Number.MAX_SAFE_INTEGER
      return ra - rb || a.i - b.i
    })
    .map((x) => x.item)
}

/**
 * One pulled doc applied to the snapshot, or null if unusable. Remote data is checked
 * first (see syncSanitize): wrong types must not end up in the persisted state.
 */
function applyOne(snap: SyncSnapshot, d: SyncDocWire): SyncSnapshot | null {
  switch (d.kind) {
    case 'workout_log': {
      if (d.deleted) return { ...snap, logs: snap.logs.filter((x) => x.id !== d.id) }
      const data = sanitizeWorkoutLog(d.data)
      if (!data) return null
      const log = { ...data, id: d.id } as unknown as LoggedWorkout
      return { ...snap, logs: upsertById(snap.logs, log) }
    }
    case 'template': {
      if (d.deleted) return { ...snap, templates: snap.templates.filter((x) => x.id !== d.id) }
      const data = sanitizeTemplate(d.data)
      if (!data) return null
      const tpl = { ...data, id: d.id } as unknown as WorkoutTemplate
      return { ...snap, templates: upsertById(snap.templates, tpl) }
    }
    case 'program': {
      if (d.deleted)
        return { ...snap, programFolders: snap.programFolders.filter((x) => x.id !== d.id) }
      const data = sanitizeProgram(d.data)
      if (!data) return null
      const p = { ...data, id: d.id } as unknown as ProgramFolder
      return { ...snap, programFolders: upsertById(snap.programFolders, p) }
    }
    case 'custom_exercise': {
      if (d.deleted)
        return { ...snap, customExercises: snap.customExercises.filter((x) => x.id !== d.id) }
      const data = sanitizeCustomExercise(d.data)
      if (!data) return null
      const c = { ...data, id: d.id } as unknown as ExerciseDefinition
      return { ...snap, customExercises: upsertById(snap.customExercises, c) }
    }
    case 'settings': {
      const data = d.data
      if (d.deleted || !isObj(data) || !isObj(data.settings)) return null
      const local = snap.settings as unknown as Record<string, unknown>
      return {
        ...snap,
        settings: { ...snap.settings, ...(sanitizeSettingsPatch(local, data.settings) as Partial<AppSettings>) },
        bodyweightKg: finiteNumber(data.bodyweightKg) ?? snap.bodyweightKg,
        bodyweightLog:
          (sanitizeBodyweightLog(data.bodyweightLog) as BodyweightEntry[] | null) ?? snap.bodyweightLog,
        pinnedGraphs:
          (sanitizePinnedGraphs(data.pinnedGraphs) as PinnedGraphConfig[] | null) ?? snap.pinnedGraphs,
        manual1RMs:
          (sanitizeNumberRecord(data.manual1RMs) as Record<string, number> | null) ?? snap.manual1RMs,
        exerciseNotes:
          (sanitizeStringRecord(data.exerciseNotes) as Record<string, string> | null) ??
          snap.exerciseNotes,
        // order is re-applied by applyPull once all docs are in
      }
    }
    default:
      return null
  }
}

/**
 * Apply pulled docs. A remote doc is skipped when the local copy was
 * edited/deleted since the last sync of that doc (it will be pushed instead and
 * wins as the more recent write). Local-only docs are untouched and get pushed.
 *
 * `preferLocal` (first sync of this account on this device): the phone wins.
 * A doc that exists both here and on the server keeps the local version (pushed
 * right after), and a server tombstone does not delete a local doc. Docs only on
 * the server are still downloaded (merge). Otherwise, never-synced docs take the
 * remote version (e.g. after a rejected push).
 */
export function applyPull(
  snap: SyncSnapshot,
  remote: SyncDocWire[],
  meta: SyncMeta,
  preferLocal = false,
): ApplyResult {
  if (remote.length === 0) return { snapshot: snap, hashes: meta.hashes, changed: false }
  const before = buildLocalDocs(snap)
  const hashes = { ...meta.hashes }
  let next = snap
  let changed = false
  const touched: string[] = []
  let settingsOrder: { templates?: unknown; programs?: unknown } | null = null

  for (const d of remote) {
    const key = docKey(d.kind, d.id)
    const known = key in meta.hashes
    const localDoc = before.get(key)
    const currentHash = localDoc ? localHash(localDoc.data) : null
    if (known && currentHash !== meta.hashes[key]) continue // local edit pending: it wins

    if (preferLocal && !known && localDoc) {
      // Same content: record it as in sync (nothing to push). Otherwise keep ours;
      // no hash recorded, so computePush sends it with a newer updated_at.
      if (!d.deleted && d.data && currentHash === hashData(d.data)) hashes[key] = currentHash
      continue
    }

    if (d.deleted) {
      delete hashes[key]
      if (localDoc) {
        const res = applyOne(next, d)
        if (res) {
          next = res
          changed = true
        }
      }
      continue
    }
    if (d.data && currentHash === hashData(d.data)) {
      hashes[key] = currentHash
      continue
    }
    const res = applyOne(next, d)
    if (!res) continue
    next = res
    changed = true
    touched.push(key)
    if (d.kind === 'settings' && d.data) {
      settingsOrder = { templates: d.data.templateOrder, programs: d.data.programOrder }
    }
  }

  if (!changed) return { snapshot: snap, hashes, changed: false }

  if (settingsOrder) {
    next = {
      ...next,
      templates: orderBy(next.templates, settingsOrder.templates),
      programFolders: orderBy(next.programFolders, settingsOrder.programs),
    }
  }
  if (next.logs !== snap.logs) {
    next = {
      ...next,
      logs: [...next.logs].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1)),
    }
  }
  // Record hashes of what is now local (not of the raw remote data) so merged
  // docs are not re-pushed in a loop.
  const after = buildLocalDocs(next)
  for (const key of touched) {
    const d = after.get(key)
    if (d) hashes[key] = localHash(d.data)
  }
  return { snapshot: next, hashes, changed: true }
}

/** True when there is nothing of value locally (safe to replace with server data). */
export function isSnapshotEmpty(snap: SyncSnapshot): boolean {
  return (
    snap.logs.length === 0 &&
    snap.templates.length === 0 &&
    snap.programFolders.length === 0 &&
    snap.customExercises.length === 0
  )
}

export function formatAgo(ms: number, now: number, lang: 'fr' | 'en'): string {
  const min = Math.floor(Math.max(0, now - ms) / 60_000)
  if (min < 1) return lang === 'fr' ? "à l'instant" : 'just now'
  if (min < 60) return lang === 'fr' ? `il y a ${min} min` : `${min} min ago`
  const h = Math.floor(min / 60)
  if (h < 24) return lang === 'fr' ? `il y a ${h} h` : `${h} h ago`
  const d = Math.floor(h / 24)
  return lang === 'fr' ? `il y a ${d} j` : `${d} d ago`
}
