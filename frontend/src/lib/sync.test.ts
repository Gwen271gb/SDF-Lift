import { describe, expect, it } from 'vitest'
import {
  applyPull,
  buildLocalDocs,
  chunkDocs,
  computePush,
  emptyMeta,
  hashData,
  type SyncDocWire,
  type SyncMeta,
  type SyncSnapshot,
} from '@/lib/sync'
import type { AppSettings, LoggedWorkout, WorkoutTemplate } from '@/types/workout'

const settings = { language: 'fr', displayName: 'A' } as unknown as AppSettings

const log = (id: string, startedAt = '2026-12-01T10:00:00'): LoggedWorkout =>
  ({ id, title: id, colorId: 'indigo', startedAt, durationMinutes: 30, entries: [] }) as unknown as LoggedWorkout

const tpl = (id: string): WorkoutTemplate =>
  ({ id, name: id, exerciseIds: ['x'], targetSetsPerExercise: {} }) as unknown as WorkoutTemplate

function snap(p: Partial<SyncSnapshot> = {}): SyncSnapshot {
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
    ...p,
  }
}

function metaFor(s: SyncSnapshot): SyncMeta {
  const m = emptyMeta('u')
  for (const [k, d] of buildLocalDocs(s)) m.hashes[k] = hashData(d.data)
  return m
}

describe('hashData', () => {
  it('ignores key order and undefined values', () => {
    expect(hashData({ a: 1, b: { c: 2, d: undefined } })).toBe(hashData({ b: { c: 2 }, a: 1 }))
    expect(hashData({ a: 1 })).not.toBe(hashData({ a: 2 }))
  })
})

describe('computePush', () => {
  it('pushes everything on first sync (incl. settings doc)', () => {
    const { docs } = computePush(snap({ logs: [log('l1')], templates: [tpl('t1')] }), emptyMeta(), 1000)
    expect(docs.map((d) => `${d.kind}:${d.id}`).sort()).toEqual([
      'settings:settings',
      'template:t1',
      'workout_log:l1',
    ])
    expect(docs.every((d) => d.updated_at === 1000 && !d.deleted)).toBe(true)
  })

  it('pushes nothing when unchanged, only the changed doc otherwise', () => {
    const s = snap({ logs: [log('l1'), log('l2')] })
    const meta = metaFor(s)
    expect(computePush(s, meta, 5).docs).toEqual([])
    const s2 = snap({ logs: [log('l1'), { ...log('l2'), title: 'edited' }] })
    expect(computePush(s2, meta, 5).docs.map((d) => d.id)).toEqual(['l2'])
  })

  it('creates tombstones for ids that disappeared', () => {
    const meta = metaFor(snap({ logs: [log('l1'), log('l2')] }))
    const { docs, hashUpdates } = computePush(snap({ logs: [log('l1')] }), meta, 9)
    expect(docs).toEqual([
      { kind: 'workout_log', id: 'l2', updated_at: 9, deleted: true, data: null },
    ])
    expect(hashUpdates['workout_log:l2']).toBeNull()
  })

  it('chunks to at most 500 docs', () => {
    const chunks = chunkDocs(Array.from({ length: 1201 }, (_, i) => i))
    expect(chunks.map((c) => c.length)).toEqual([500, 500, 201])
  })
})

describe('applyPull', () => {
  const remoteLog = (id: string, extra: object = {}): SyncDocWire => ({
    kind: 'workout_log',
    id,
    updated_at: 50,
    deleted: false,
    data: { ...log(id), ...extra } as unknown as Record<string, unknown>,
  })

  it('upserts new remote docs and records their hash (no re-push)', () => {
    const local = snap({ logs: [log('l1', '2026-12-01T10:00:00')] })
    const meta = metaFor(local)
    const r = applyPull(local, [remoteLog('l2', { startedAt: '2026-12-03T10:00:00' })], meta)
    expect(r.changed).toBe(true)
    expect(r.snapshot.logs.map((l) => l.id)).toEqual(['l2', 'l1']) // newest first
    const after = computePush(r.snapshot, { ...meta, hashes: r.hashes }, 1)
    expect(after.docs).toEqual([])
  })

  it('applies remote deletions for clean docs', () => {
    const local = snap({ logs: [log('l1')] })
    const meta = metaFor(local)
    const r = applyPull(
      local,
      [{ kind: 'workout_log', id: 'l1', updated_at: 9, deleted: true, data: null }],
      meta,
    )
    expect(r.snapshot.logs).toEqual([])
    expect(r.hashes['workout_log:l1']).toBeUndefined()
  })

  it('keeps a locally edited doc (pending push wins)', () => {
    const synced = snap({ logs: [log('l1')] })
    const meta = metaFor(synced)
    const edited = snap({ logs: [{ ...log('l1'), title: 'mine' }] })
    const r = applyPull(edited, [remoteLog('l1', { title: 'theirs' })], meta)
    expect(r.changed).toBe(false)
    expect(r.snapshot.logs[0].title).toBe('mine')
  })

  it('first merge (no meta): remote wins conflicts, local-only docs are kept and pushed', () => {
    const local = snap({ logs: [log('l1'), log('only-local')] })
    const r = applyPull(local, [remoteLog('l1', { title: 'server' })], emptyMeta('u'))
    expect(r.snapshot.logs.find((l) => l.id === 'l1')?.title).toBe('server')
    expect(r.snapshot.logs.some((l) => l.id === 'only-local')).toBe(true)
    const plan = computePush(r.snapshot, { ...emptyMeta('u'), hashes: r.hashes }, 1)
    expect(plan.docs.map((d) => d.id)).toContain('only-local')
    expect(plan.docs.map((d) => d.id)).not.toContain('l1')
  })

  it('first sync with preferLocal: the phone wins conflicts and tombstones, server-only docs merge in', () => {
    const local = snap({ logs: [log('l1'), log('same'), log('gone-on-server')] })
    const r = applyPull(
      local,
      [
        remoteLog('l1', { title: 'server' }),
        remoteLog('same'),
        remoteLog('server-only'),
        { kind: 'workout_log', id: 'gone-on-server', updated_at: 9, deleted: true, data: null },
      ],
      emptyMeta('u'),
      true,
    )
    const byId = new Map(r.snapshot.logs.map((l) => [l.id, l]))
    expect(byId.get('l1')?.title).toBe(log('l1').title)
    expect(byId.has('gone-on-server')).toBe(true)
    expect(byId.has('server-only')).toBe(true)
    const plan = computePush(r.snapshot, { ...emptyMeta('u'), hashes: r.hashes }, 1)
    const pushed = plan.docs.map((d) => d.id)
    expect(pushed).toEqual(expect.arrayContaining(['l1', 'gone-on-server']))
    expect(pushed).not.toContain('same') // identical on both sides: nothing to send
    expect(pushed).not.toContain('server-only')
  })

  it('applies settings doc and template order', () => {
    const local = snap({ templates: [tpl('a'), tpl('b')] })
    const remote: SyncDocWire = {
      kind: 'settings',
      id: 'settings',
      updated_at: 1,
      deleted: false,
      data: {
        settings: { displayName: 'Zed' },
        bodyweightKg: 80,
        templateOrder: ['b', 'a'],
      },
    }
    const r = applyPull(local, [remote], emptyMeta('u'))
    expect(r.snapshot.settings.displayName).toBe('Zed')
    expect(r.snapshot.settings.language).toBe('fr')
    expect(r.snapshot.bodyweightKg).toBe(80)
    expect(r.snapshot.templates.map((t) => t.id)).toEqual(['b', 'a'])
  })

  it('ignores malformed docs', () => {
    const local = snap()
    const bad: SyncDocWire = { kind: 'workout_log', id: 'x', updated_at: 1, deleted: false, data: { foo: 1 } }
    expect(applyPull(local, [bad], emptyMeta()).changed).toBe(false)
  })
})
