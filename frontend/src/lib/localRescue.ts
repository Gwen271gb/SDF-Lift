/**
 * Reads the saved app state so that damaged data never locks the app nor gets lost:
 * unusable items are left out, and the original text is put aside under RESCUE_KEY
 * before the first save can overwrite it. Healthy items are returned as they are.
 *
 * Shared by both interfaces: relative imports only.
 */
import { loadAuth } from './api'
import { SETTINGS_DOC_ID, loadSyncMeta, saveSyncMeta } from './sync'
import {
  isObj,
  sanitizeCustomExercise,
  sanitizeProgram,
  sanitizeTemplate,
  sanitizeWorkoutLog,
} from './syncSanitize'

export const RESCUE_KEY = 'sdf_lift_rescue_v1'

type Item = Record<string, unknown>

const hasId = (v: unknown): v is Item => isObj(v) && typeof v.id === 'string'

const isHealthyLog = (v: Item) =>
  typeof v.startedAt === 'string' &&
  !Number.isNaN(Date.parse(v.startedAt)) &&
  Array.isArray(v.entries) &&
  v.entries.every(
    (e) => isObj(e) && typeof e.exerciseId === 'string' && Array.isArray(e.sets) && e.sets.every(isObj),
  )

/** The lists of the state: how to recognise a healthy item, how to repair the others. */
const LISTS: Record<
  string,
  { kind?: string; ok: (v: Item) => boolean; repair: (v: unknown) => Item | null }
> = {
  logs: { kind: 'workout_log', ok: isHealthyLog, repair: sanitizeWorkoutLog },
  templates: {
    kind: 'template',
    ok: (v) => typeof v.name === 'string' && Array.isArray(v.exerciseIds) && isObj(v.targetSetsPerExercise),
    repair: sanitizeTemplate,
  },
  programFolders: {
    kind: 'program',
    ok: (v) => typeof v.name === 'string' && Array.isArray(v.templateIds),
    repair: sanitizeProgram,
  },
  customExercises: {
    kind: 'custom_exercise',
    ok: (v) =>
      typeof v.name === 'string' && Array.isArray(v.primaryMuscles) && Array.isArray(v.secondaryMuscles),
    repair: sanitizeCustomExercise,
  },
  pinnedGraphs: { ok: () => true, repair: () => null },
}

/** `state` is null when nothing can be read; `damaged` when anything was changed or left out. */
export function repairState(raw: string): { state: Item | null; damaged: boolean } {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { state: null, damaged: true }
  }
  if (!isObj(parsed) || (!Array.isArray(parsed.logs) && !Array.isArray(parsed.templates))) {
    return { state: null, damaged: true }
  }
  const state: Item = { ...parsed }
  let damaged = false
  for (const [key, { ok, repair }] of Object.entries(LISTS)) {
    const list = state[key]
    if (!Array.isArray(list)) {
      // Lists added by later versions may be absent; logs and templates always exist.
      if ((list !== undefined && list !== null) || key === 'logs' || key === 'templates') damaged = true
      delete state[key]
      continue
    }
    if (list.every((v) => hasId(v) && ok(v))) continue
    damaged = true
    state[key] = list.flatMap((v) => {
      if (!hasId(v)) return []
      if (ok(v)) return [v]
      const fixed = repair(v)
      return fixed ? [fixed] : []
    })
  }
  return { state, damaged }
}

/** Sync keys ("kind:id") of the items of `raw` that are intact. */
function intactKeys(raw: string): Set<string> {
  const keys = new Set<string>()
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isObj(parsed)) return keys
    for (const [name, { kind, ok }] of Object.entries(LISTS)) {
      const list = parsed[name]
      if (!kind || !Array.isArray(list)) continue
      for (const v of list) if (hasId(v) && ok(v)) keys.add(`${kind}:${v.id}`)
    }
    // The settings doc also holds the pinned graphs and the order of templates and programs.
    const settingsIntact =
      isObj(parsed.settings) &&
      ['templates', 'programFolders', 'pinnedGraphs'].every((name) => {
        const list = parsed[name]
        return Array.isArray(list) && list.every((v) => hasId(v) && LISTS[name].ok(v))
      })
    if (settingsIntact) keys.add(`settings:${SETTINGS_DOC_ID}`)
  } catch {
    // Unreadable: nothing is intact.
  }
  return keys
}

/**
 * The next sync downloads everything again. Damaged items are forgotten, so the server's
 * version replaces them instead of being erased or overwritten. Intact items keep their
 * state: changes not sent yet still win.
 */
function resyncDamaged(raw: string): void {
  const meta = loadSyncMeta()
  if (meta.lastSyncedAt === null) return // never synced: the normal first sync applies
  const intact = intactKeys(raw)
  const hashes = Object.fromEntries(Object.entries(meta.hashes).filter(([key]) => intact.has(key)))
  saveSyncMeta({ ...meta, hashes, lastServerTime: 0 })
}

/** Puts the original text aside. False when there was no room for it. */
function keepCopy(raw: string, storageKey: string, unreadable: boolean): boolean {
  // An earlier, fuller copy is worth more than a new cut-off one.
  if ((localStorage.getItem(RESCUE_KEY)?.length ?? 0) > raw.length) return true
  try {
    localStorage.setItem(RESCUE_KEY, raw)
    return true
  } catch {
    if (!unreadable) return false
  }
  // Nothing readable to keep under the usual key: move the text instead of copying it.
  localStorage.removeItem(storageKey)
  try {
    localStorage.setItem(RESCUE_KEY, raw)
    return true
  } catch {
    return false
  }
}

export type RescueNotice = 'copied' | 'not-copied' | null
let notice: RescueNotice = null

/** Set once after a start that found damaged data. */
export function takeRescueNotice(): RescueNotice {
  const value = notice
  notice = null
  return value
}

/** The saved state, or null when there is none or it is unreadable. */
export function readStoredState(storageKey: string): Item | null {
  const raw = localStorage.getItem(storageKey)
  if (raw === null) return null
  const { state, damaged } = repairState(raw)
  if (!damaged) return state
  notice = keepCopy(raw, storageKey, state === null) ? 'copied' : 'not-copied'
  resyncDamaged(raw)
  return state
}

/** Signed in with an account already synced here: the data will come back by itself. */
export function canRestoreFromServer(): boolean {
  return loadAuth() !== null && loadSyncMeta().lastSyncedAt !== null
}

/** Removes the copy; true when there was one. */
export function clearRescue(): boolean {
  if (localStorage.getItem(RESCUE_KEY) === null) return false
  localStorage.removeItem(RESCUE_KEY)
  return true
}
