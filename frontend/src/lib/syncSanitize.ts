/**
 * Checks the docs pulled from the server before they enter the app state.
 *
 * The server stores whatever a client pushed: a buggy or compromised server, or someone
 * altering plain-HTTP traffic on the LAN, could send values of the wrong type that make
 * the app crash on every start (they are persisted in localStorage). Each function returns
 * a safe copy, or null when the doc is unusable. Valid fields are kept as they are, so a
 * normal doc comes out unchanged (no sync churn).
 *
 * Shared by both interfaces (classic/src imports this file directly): no `@/` imports.
 */
import { cleanCheckIn } from './finishWorkout'

type Obj = Record<string, unknown>

const COLOR_IDS = ['cyan', 'emerald', 'amber', 'rose', 'violet', 'indigo', 'lime', 'slate']
const CATEGORIES = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight']
const PATTERNS = ['push', 'pull', 'legs', 'core']
const SET_TYPES = ['working', 'warmup', 'dropset']
/** Keys that must never be copied from remote data. */
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

export function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}
const isStr = (v: unknown): v is string => typeof v === 'string'
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isBool = (v: unknown): v is boolean => typeof v === 'boolean'
const isPrimitive = (v: unknown) => isStr(v) || isNum(v) || isBool(v)

/** Own copy without dangerous keys. */
function copy(o: Obj): Obj {
  const out: Obj = {}
  for (const [k, v] of Object.entries(o)) if (!FORBIDDEN_KEYS.has(k)) out[k] = v
  return out
}

/** Sets `key` to `fallback` unless its value passes `ok`. */
function ensure(o: Obj, key: string, ok: (v: unknown) => boolean, fallback: unknown) {
  if (!ok(o[key])) o[key] = fallback
}

/** Removes `key` when present with a value that fails `ok`. */
function optional(o: Obj, key: string, ok: (v: unknown) => boolean) {
  if (key in o && o[key] !== undefined && !ok(o[key])) delete o[key]
}

const oneOf = (list: string[]) => (v: unknown) => isStr(v) && list.includes(v)

function strArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter(isStr) : []
}

/** Object whose values all pass `ok` (others dropped). */
function recordOf(v: unknown, ok: (x: unknown) => boolean): Obj {
  const out: Obj = {}
  if (!isObj(v)) return out
  for (const [k, x] of Object.entries(v)) if (!FORBIDDEN_KEYS.has(k) && ok(x)) out[k] = x
  return out
}

function sanitizeSet(v: unknown, index: number): Obj | null {
  if (!isObj(v)) return null
  const s = copy(v)
  ensure(s, 'id', isStr, `set-${index}`)
  ensure(s, 'reps', isNum, 0)
  ensure(s, 'weightKg', isNum, 0)
  optional(s, 'setType', oneOf(SET_TYPES))
  optional(s, 'rpe', isNum)
  optional(s, 'rir', isNum)
  optional(s, 'note', isStr)
  optional(s, 'noteKept', isBool)
  optional(s, 'isWarmup', isBool)
  return s
}

function sanitizeEntry(v: unknown): Obj | null {
  if (!isObj(v) || !isStr(v.exerciseId)) return null
  const e = copy(v)
  const sets = Array.isArray(v.sets) ? v.sets : []
  e.sets = sets.map(sanitizeSet).filter((s): s is Obj => s !== null)
  optional(e, 'supersetId', isStr)
  optional(e, 'note', isStr)
  return e
}

export function sanitizeWorkoutLog(v: unknown): Obj | null {
  if (!isObj(v) || !Array.isArray(v.entries)) return null
  if (!isStr(v.startedAt) || Number.isNaN(Date.parse(v.startedAt))) return null
  const w = copy(v)
  w.entries = v.entries.map(sanitizeEntry).filter((e): e is Obj => e !== null)
  ensure(w, 'title', isStr, '')
  ensure(w, 'colorId', oneOf(COLOR_IDS), 'slate')
  ensure(w, 'durationMinutes', isNum, 0)
  optional(w, 'templateId', isStr)
  optional(w, 'kcal', isNum)
  optional(w, 'notes', isStr)
  if ('checkIn' in w) {
    // Known sliders only, rounded and kept within 0–100.
    const checkIn = cleanCheckIn(recordOf(w.checkIn, isNum))
    if (checkIn) w.checkIn = checkIn
    else delete w.checkIn
  }
  return w
}

export function sanitizeTemplate(v: unknown): Obj | null {
  if (!isObj(v) || !Array.isArray(v.exerciseIds)) return null
  const t = copy(v)
  t.exerciseIds = strArray(v.exerciseIds)
  ensure(t, 'name', isStr, '')
  ensure(t, 'colorId', oneOf(COLOR_IDS), 'slate')
  ensure(t, 'favorite', isBool, false)
  t.targetSetsPerExercise = recordOf(v.targetSetsPerExercise, isNum)
  if ('overloadByExercise' in t) t.overloadByExercise = recordOf(v.overloadByExercise, isObj)
  if ('supersetByExercise' in t) t.supersetByExercise = recordOf(v.supersetByExercise, isStr)
  optional(t, 'notes', isStr)
  optional(t, 'lastDoneAt', isStr)
  return t
}

export function sanitizeProgram(v: unknown): Obj | null {
  if (!isObj(v)) return null
  const p = copy(v)
  ensure(p, 'name', isStr, '')
  ensure(p, 'frequency', isStr, '')
  ensure(p, 'colorId', oneOf(COLOR_IDS), 'slate')
  p.templateIds = strArray(v.templateIds)
  ensure(p, 'weeksCount', isNum, 1)
  ensure(p, 'currentWeek', isNum, 1)
  return p
}

export function sanitizeCustomExercise(v: unknown): Obj | null {
  if (!isObj(v) || !isStr(v.name)) return null
  const c = copy(v)
  ensure(c, 'category', oneOf(CATEGORIES), 'machine')
  ensure(c, 'pattern', oneOf(PATTERNS), 'push')
  c.primaryMuscles = strArray(v.primaryMuscles)
  c.secondaryMuscles = strArray(v.secondaryMuscles)
  for (const k of ['nameFr', 'nameEn']) optional(c, k, isStr)
  for (const k of ['isCompound', 'isCustom', 'archived']) optional(c, k, isBool)
  optional(
    c,
    'bodyweightStandards',
    (s) => isObj(s) && ['beginner', 'intermediate', 'advanced', 'elite'].every((k) => isNum(s[k])),
  )
  return c
}

/** Same JSON shape: both arrays, both objects, or the same primitive type (finite numbers). */
function sameShape(local: unknown, remote: unknown): boolean {
  if (Array.isArray(local)) return Array.isArray(remote)
  if (isObj(local)) return isObj(remote)
  if (typeof local === 'number') return isNum(remote)
  return typeof local === typeof remote
}

/** Settings fields that need more than a shape check (values used without checks). */
const SETTINGS_FIELDS: Record<string, (remote: unknown, local: unknown) => unknown> = {
  homeWidgets: (r) => {
    const list = (r as unknown[])
      .filter((w): w is Obj => isObj(w) && isStr(w.id) && isBool(w.visible))
      .map((w) => ({ ...copy(w), label: isStr(w.label) ? w.label : '' }))
    return list.length > 0 ? list : undefined
  },
  warmupRampSteps: (r) => {
    const list = (r as unknown[]).filter((s): s is Obj => isObj(s) && isNum(s.percent) && isNum(s.reps))
    return list.length > 0 ? list.map(copy) : undefined
  },
  availablePlatesKg: (r) => (r as unknown[]).filter(isNum),
  restSecondsByExercise: (r) => recordOf(r, isNum),
  colorTags: (r) => recordOf(r, isStr),
  defaultOverload: (r, local) => {
    const o = r as Obj
    const out = copy(local as Obj)
    if (isBool(o.enabled)) out.enabled = o.enabled
    if (o.mode === 'weight' || o.mode === 'reps') out.mode = o.mode
    for (const k of ['weightStepKg', 'repStep', 'targetReps']) if (isNum(o[k])) out[k] = o[k]
    return out
  },
}

/**
 * The part of remote settings that can be merged into `local`: known fields must keep
 * their shape; unknown (optional) fields are accepted only as plain values or flat objects.
 */
export function sanitizeSettingsPatch(local: Obj, remote: unknown): Obj {
  const out: Obj = {}
  if (!isObj(remote)) return out
  for (const [key, value] of Object.entries(remote)) {
    if (FORBIDDEN_KEYS.has(key) || value === undefined) continue
    const current = local[key]
    if (current === undefined) {
      if (isPrimitive(value)) out[key] = value
      else if (isObj(value)) out[key] = recordOf(value, isPrimitive)
      continue
    }
    if (!sameShape(current, value)) continue
    const fix = SETTINGS_FIELDS[key]
    const fixed = fix ? fix(value, current) : isObj(value) ? recordOf(value, isPrimitive) : value
    if (fixed !== undefined) out[key] = fixed
  }
  return out
}

export function sanitizePinnedGraphs(v: unknown): Obj[] | null {
  if (!Array.isArray(v)) return null
  return v
    .filter((g): g is Obj => isObj(g) && isStr(g.id) && isStr(g.kind))
    .map((g) => {
      const out = copy(g)
      ensure(out, 'title', isStr, '')
      ensure(out, 'subtitle', isStr, '')
      optional(out, 'exerciseId', isStr)
      return out
    })
}

export function sanitizeBodyweightLog(v: unknown): Obj[] | null {
  if (!Array.isArray(v)) return null
  return v
    .filter((e): e is Obj => isObj(e) && isStr(e.date) && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && isNum(e.kg))
    .map((e) => ({ date: e.date, kg: e.kg }))
}

export const sanitizeNumberRecord = (v: unknown): Obj | null => (isObj(v) ? recordOf(v, isNum) : null)
export const sanitizeStringRecord = (v: unknown): Obj | null => (isObj(v) ? recordOf(v, isStr) : null)
export const finiteNumber = (v: unknown): number | null => (isNum(v) ? v : null)
