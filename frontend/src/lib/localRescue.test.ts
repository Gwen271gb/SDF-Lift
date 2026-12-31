import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RESCUE_KEY, readStoredState, repairState, takeRescueNotice } from './localRescue'

const log = (id: string) => ({
  id,
  title: 'Push',
  startedAt: '2026-12-01T10:00:00',
  entries: [{ exerciseId: 'bench-press', sets: [{ id: 's', reps: 5, weightKg: 80 }] }],
})
const good = { logs: [log('a'), log('b')], templates: [], pinnedGraphs: [] }

function fakeStorage(data: Record<string, string>) {
  const map = new Map(Object.entries(data))
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  })
  return map
}

describe('repairState', () => {
  it('leaves healthy data untouched', () => {
    expect(repairState(JSON.stringify(good))).toEqual({ state: good, damaged: false })
  })

  it('drops only unusable items', () => {
    const logs = [
      null,
      { ...log('x'), entries: undefined },
      { ...log('y'), entries: [{ exerciseId: 'e' }] },
      log('a'),
    ]
    const { state, damaged } = repairState(JSON.stringify({ ...good, logs, templates: [null] }))
    expect(damaged).toBe(true)
    expect((state?.logs as { id: string }[]).map((l) => l.id)).toEqual(['y', 'a'])
    expect(state?.templates).toEqual([])
  })

  it('keeps the workouts when another list is missing', () => {
    expect(repairState(JSON.stringify({ logs: good.logs })).state?.logs).toEqual(good.logs)
  })

  it('reports unreadable text', () => {
    for (const raw of ['{"logs":[', 'null', '[]', '{}']) {
      expect(repairState(raw)).toEqual({ state: null, damaged: true })
    }
  })
})

describe('readStoredState', () => {
  beforeEach(() => void takeRescueNotice())
  afterEach(() => vi.unstubAllGlobals())

  const meta = (hashes: object) =>
    JSON.stringify({ username: 'u', lastServerTime: 9, lastSyncedAt: 5, hashes })
  const readMeta = (map: Map<string, string>) => JSON.parse(map.get('sdf_lift_sync_v1') ?? '{}')

  it('forgets the sync state of damaged and missing items only', () => {
    const logs = [log('a'), { ...log('b'), entries: [{ exerciseId: 'e' }] }, null]
    const map = fakeStorage({
      app: JSON.stringify({ ...good, logs }),
      sdf_lift_sync_v1: meta({ 'workout_log:a': '1', 'workout_log:b': '2', 'workout_log:c': '3' }),
    })
    readStoredState('app')
    expect(readMeta(map)).toMatchObject({ lastServerTime: 0, lastSyncedAt: 5, hashes: { 'workout_log:a': '1' } })
    expect(Object.keys(readMeta(map).hashes)).toEqual(['workout_log:a'])
  })

  it('keeps unsent settings when only a workout is damaged', () => {
    const run = (state: object) => {
      const app = JSON.stringify({ ...good, programFolders: [], settings: {}, ...state })
      const map = fakeStorage({ app, sdf_lift_sync_v1: meta({ 'settings:settings': '1' }) })
      readStoredState('app')
      return Object.keys(readMeta(map).hashes)
    }
    expect(run({ logs: [null] })).toEqual(['settings:settings'])
    expect(run({ templates: [null] })).toEqual([])
  })

  it('keeps an earlier, fuller copy', () => {
    const full = JSON.stringify(good)
    const map = fakeStorage({ app: '{"bad', [RESCUE_KEY]: full })
    readStoredState('app')
    expect(map.get(RESCUE_KEY)).toBe(full)
  })

  it('does not claim a copy when the storage is full', () => {
    fakeStorage({ app: JSON.stringify({ ...good, templates: [null] }) })
    localStorage.setItem = () => {
      throw new Error('quota')
    }
    expect((readStoredState('app')?.logs as unknown[]).length).toBe(2)
    expect(takeRescueNotice()).toBe('not-copied')
  })

  it('puts unreadable data aside and downloads everything again', () => {
    const map = fakeStorage({ app: '{"logs":[', sdf_lift_sync_v1: meta({ 'workout_log:a': '1' }) })
    expect(readStoredState('app')).toBeNull()
    expect(map.get(RESCUE_KEY)).toBe('{"logs":[')
    expect(readMeta(map)).toMatchObject({ lastServerTime: 0, hashes: {} })
    expect(takeRescueNotice()).toBe('copied')
    expect(takeRescueNotice()).toBeNull()
  })

  it('does nothing special for healthy or absent data', () => {
    const map = fakeStorage({ app: JSON.stringify(good), sdf_lift_sync_v1: '{}' })
    expect(readStoredState('app')).toEqual(good)
    expect(readStoredState('none')).toBeNull()
    expect(map.has(RESCUE_KEY)).toBe(false)
    expect(map.get('sdf_lift_sync_v1')).toBe('{}')
    expect(takeRescueNotice()).toBeNull()
  })
})
