import { describe, expect, it } from 'vitest'
import { applyPull, chunkDocs, emptyMeta, type SyncDocWire, type SyncSnapshot } from '@/lib/sync'
import {
  sanitizeCustomExercise,
  sanitizeSettingsPatch,
  sanitizeTemplate,
  sanitizeWorkoutLog,
} from '@/lib/syncSanitize'
import { DEFAULT_APP_SETTINGS } from '@/store/AppDataContext'
import type { AppSettings } from '@/types/workout'

const settings = DEFAULT_APP_SETTINGS
const local = settings as unknown as Record<string, unknown>

function snap(): SyncSnapshot {
  return {
    logs: [],
    templates: [],
    programFolders: [],
    customExercises: [],
    settings,
    bodyweightKg: 75,
    bodyweightLog: [],
    pinnedGraphs: [],
    manual1RMs: {},
    exerciseNotes: {},
  }
}

const doc = (kind: SyncDocWire['kind'], id: string, data: unknown): SyncDocWire => ({
  kind,
  id,
  updated_at: 1,
  deleted: false,
  data: data as Record<string, unknown>,
})

const workout = {
  title: 'Push',
  colorId: 'rose',
  startedAt: '2026-12-01T10:00:00Z',
  durationMinutes: 60,
  entries: [{ exerciseId: 'bench', sets: [{ id: 's1', reps: 5, weightKg: 100, setType: 'working' }] }],
}

describe('sanitizeWorkoutLog check-in', () => {
  it('keeps the known sliders, rounded within 0–100', () => {
    const out = sanitizeWorkoutLog({ ...workout, checkIn: { feeling: 1e9, sleep: -4, calories: 42.6, other: 3 } })
    expect(out?.checkIn).toEqual({ feeling: 100, sleep: 0, calories: 43 })
    expect(sanitizeWorkoutLog({ ...workout, checkIn: { other: 3 } })).not.toHaveProperty('checkIn')
  })
})

describe('sanitizeWorkoutLog', () => {
  it('keeps a valid workout unchanged', () => {
    expect(sanitizeWorkoutLog(workout)).toEqual(workout)
  })

  it('repairs wrong types instead of letting them crash the app', () => {
    const out = sanitizeWorkoutLog({
      ...workout,
      title: 42,
      colorId: 'not-a-color',
      durationMinutes: 'long',
      notes: { evil: true },
      entries: [
        'junk',
        { exerciseId: 7, sets: [] },
        { exerciseId: 'squat', sets: 'nope' },
        { exerciseId: 'bench', sets: [null, { reps: 'five', weightKg: null, rpe: 'hard', setType: 'mega' }] },
      ],
    })
    expect(out).toEqual({
      title: '',
      colorId: 'slate',
      startedAt: workout.startedAt,
      durationMinutes: 0,
      entries: [
        { exerciseId: 'squat', sets: [] },
        { exerciseId: 'bench', sets: [{ id: 'set-1', reps: 0, weightKg: 0 }] },
      ],
    })
  })

  it('refuses docs without entries or a valid date', () => {
    expect(sanitizeWorkoutLog({ ...workout, entries: {} })).toBeNull()
    expect(sanitizeWorkoutLog({ ...workout, startedAt: 12 })).toBeNull()
    expect(sanitizeWorkoutLog({ ...workout, startedAt: 'yesterday-ish' })).toBeNull()
    expect(sanitizeWorkoutLog(null)).toBeNull()
  })

  it('never copies prototype keys', () => {
    const hostile = JSON.parse('{"__proto__": {"polluted": true}, "startedAt": "2026-12-01", "entries": []}')
    const out = sanitizeWorkoutLog(hostile)!
    expect(Object.getPrototypeOf(out)).toBe(Object.prototype)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })
})

describe('sanitizeTemplate / sanitizeCustomExercise', () => {
  it('filters bad ids and values', () => {
    expect(
      sanitizeTemplate({ name: 'A', colorId: 'cyan', favorite: true, exerciseIds: ['a', 2, null], targetSetsPerExercise: { a: 3, b: 'x' } }),
    ).toEqual({ name: 'A', colorId: 'cyan', favorite: true, exerciseIds: ['a'], targetSetsPerExercise: { a: 3 } })
    expect(sanitizeTemplate({ exerciseIds: 'a' })).toBeNull()
  })

  it('needs a name for a custom exercise', () => {
    expect(sanitizeCustomExercise({ category: 'barbell' })).toBeNull()
    expect(sanitizeCustomExercise({ name: 'Curl', category: 'laser', primaryMuscles: 'biceps' })).toMatchObject({
      name: 'Curl',
      category: 'machine',
      primaryMuscles: [],
    })
  })
})

describe('sanitizeSettingsPatch', () => {
  it('keeps valid fields and drops the ones with the wrong shape', () => {
    const patch = sanitizeSettingsPatch(local, {
      language: 'en',
      weeklyWorkoutGoal: 5,
      homeWidgets: 'everything',
      availablePlatesKg: [20, 'heavy', 10],
      defaultRestSeconds: Number.NaN,
      restSecondsByExercise: { bench: 120, squat: 'long' },
      defaultOverload: { enabled: false, mode: 'teleport', weightStepKg: 5 },
      hapticCategories: { buttons: false, nested: { deep: 1 } },
      appIcon: 'blue',
      warmupRampSteps: [],
    })
    expect(patch).toEqual({
      language: 'en',
      weeklyWorkoutGoal: 5,
      availablePlatesKg: [20, 10],
      restSecondsByExercise: { bench: 120 },
      defaultOverload: { ...settings.defaultOverload, enabled: false, weightStepKg: 5 },
      hapticCategories: { buttons: false },
      appIcon: 'blue',
    })
  })

  it('keeps only usable home widgets', () => {
    const patch = sanitizeSettingsPatch(local, {
      homeWidgets: [{ id: 'overview', visible: true }, { id: 3 }, 'x'],
    })
    expect(patch.homeWidgets).toEqual([{ id: 'overview', visible: true, label: '' }])
  })
})

describe('applyPull with hostile data', () => {
  it('does not let a malformed settings doc break the state', () => {
    const remote = doc('settings', 'settings', {
      settings: { homeWidgets: 'x', language: 'en', warmupRampSteps: {} },
      bodyweightKg: 'heavy',
      bodyweightLog: [{ date: 'today', kg: 80 }, { date: '2026-12-01', kg: 80 }],
      pinnedGraphs: 'none',
      manual1RMs: { bench: 'a lot', squat: 180 },
    })
    const r = applyPull(snap(), [remote], emptyMeta())
    const s = r.snapshot
    expect(s.settings.language).toBe('en')
    expect(s.settings.homeWidgets).toEqual(settings.homeWidgets)
    expect(s.settings.warmupRampSteps).toEqual(settings.warmupRampSteps)
    expect(s.bodyweightKg).toBe(75)
    expect(s.bodyweightLog).toEqual([{ date: '2026-12-01', kg: 80 }])
    expect(s.pinnedGraphs).toEqual([])
    expect(s.manual1RMs).toEqual({ squat: 180 })
  })

  it('stores the repaired workout and records its hash (no push loop)', () => {
    const r = applyPull(snap(), [doc('workout_log', 'w1', { ...workout, title: null })], emptyMeta())
    expect(r.snapshot.logs[0]).toMatchObject({ id: 'w1', title: '' })
    expect(r.hashes['workout_log:w1']).toBeDefined()
  })

  it('keeps settings typed as AppSettings', () => {
    const r = applyPull(snap(), [doc('settings', 'settings', { settings: { displayName: 'Bob' } })], emptyMeta())
    const s: AppSettings = r.snapshot.settings
    expect(s.displayName).toBe('Bob')
  })
})

describe('chunkDocs by size', () => {
  it('splits batches that would be too large for the server', () => {
    const big = 'x'.repeat(400)
    const docs = Array.from({ length: 10 }, (_, i) => ({ id: i, big }))
    const chunks = chunkDocs(docs, 500, 1000)
    expect(chunks.every((c) => c.length <= 2)).toBe(true)
    expect(chunks.flat()).toHaveLength(10)
    // A doc bigger than the limit still goes, alone.
    expect(chunkDocs([{ big: 'y'.repeat(5000) }, { a: 1 }], 500, 1000).map((c) => c.length)).toEqual([1, 1])
  })
})
