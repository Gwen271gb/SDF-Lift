import { beforeEach, describe, expect, it, vi } from 'vitest'

// Tests run in Node: a minimal localStorage.
const store = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
})

const callMock = vi.fn()
vi.mock('./api.account', () => ({ call: (path: string) => callMock(path) }))

const { checkFriendPrs, describeFriendPr } = await import('./friendPrs')

const pr = (workout_id: string, extra: object = {}) => ({
  username: 'alex',
  display_name: 'Alex',
  workout_id,
  workout_title: 'Push',
  startedAt: '2026-12-07T10:00:00',
  exerciseId: 'bench',
  exerciseName: null,
  kind: 'weight' as const,
  weightKg: 102.5,
  reps: 3,
  e1rmKg: 112.7,
  ...extra,
})

describe('describeFriendPr', () => {
  it('writes the record in French and English', () => {
    const name = () => 'Développé couché'
    expect(describeFriendPr(pr('w'), false, name)).toEqual({
      title: '🏆 Alex bat un record',
      body: 'Développé couché · 102,5 kg × 3',
    })
    expect(describeFriendPr(pr('w', { kind: 'e1rm', display_name: null }), true, () => undefined)).toEqual({
      title: '🏆 alex set a new record',
      body: 'bench · 102.5 kg × 3 (est. 1RM 112.7 kg)',
    })
    expect(describeFriendPr(pr('w', { exerciseName: 'Curl maison' }), false, name).body).toBe('Curl maison · 102,5 kg × 3')
  })
})

describe('checkFriendPrs', () => {
  beforeEach(() => {
    localStorage.clear()
    callMock.mockReset()
  })

  it('only marks records as seen on the first check, then returns new ones once', async () => {
    callMock.mockResolvedValueOnce({ server_time: 100, items: [pr('w1')] })
    expect(await checkFriendPrs('me')).toEqual([])
    expect(callMock).toHaveBeenLastCalledWith('/friends/prs?since=0')

    callMock.mockResolvedValueOnce({ server_time: 200, items: [pr('w1'), pr('w2')] })
    expect((await checkFriendPrs('me')).map((p) => p.workout_id)).toEqual(['w2'])
    expect(callMock).toHaveBeenLastCalledWith('/friends/prs?since=100')

    // Another account starts from scratch.
    callMock.mockResolvedValueOnce({ server_time: 300, items: [pr('w3')] })
    expect(await checkFriendPrs('other')).toEqual([])
    expect(callMock).toHaveBeenLastCalledWith('/friends/prs?since=0')
  })
})
