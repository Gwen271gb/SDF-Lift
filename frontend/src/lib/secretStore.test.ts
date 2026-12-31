import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getSecret, loadSecrets, removeSecret } from './secretStore'

const AUTH = 'sdf_lift_auth_v1'

function setup(local: Record<string, string>, file: Record<string, string>) {
  const storage = new Map(Object.entries(local))
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, v),
    removeItem: (k: string) => void storage.delete(k),
  })
  const saved = new Map(Object.entries(file))
  const source = {
    getAll: async () => ({ values: Object.fromEntries(saved) }),
    set: async ({ key, value }: { key: string; value: string }) => void saved.set(key, value),
    remove: async ({ key }: { key: string }) => void saved.delete(key),
  }
  return { storage, saved, source }
}

describe('secretStore', () => {
  beforeEach(() => vi.useRealTimers())
  afterEach(() => vi.unstubAllGlobals())

  it('moves the token of an older version to the native file', async () => {
    const { storage, saved, source } = setup({ [AUTH]: 'token', other: 'kept' }, {})
    await loadSecrets(source)
    expect(saved.get(AUTH)).toBe('token')
    expect([...storage.keys()]).toEqual(['other'])
    expect(getSecret(AUTH)).toBe('token')
    removeSecret(AUTH)
    expect(getSecret(AUTH)).toBeNull()
  })

  it('keeps localStorage when the native file cannot be read or written', async () => {
    for (const method of ['getAll', 'set'] as const) {
      const { storage, source } = setup({ [AUTH]: 'token' }, {})
      await loadSecrets({ ...source, [method]: () => Promise.reject(new Error('broken')) })
      expect(storage.get(AUTH)).toBe('token')
      expect(getSecret(AUTH)).toBe('token')
    }
  })
})
