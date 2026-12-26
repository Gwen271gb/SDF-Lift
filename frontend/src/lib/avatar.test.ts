import { beforeEach, describe, expect, it, vi } from 'vitest'

// Tests run in Node: a minimal localStorage.
const store = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
})

const api = {
  apiGetMe: vi.fn(),
  apiPutAvatar: vi.fn(),
  apiDeleteAvatar: vi.fn(),
  apiUserAvatar: vi.fn(),
}
vi.mock('./api.account', () => api)

const avatar = await import('./avatar')
const mine = () => JSON.parse(store.get('sdf_lift_my_avatar_v1') ?? 'null')

describe('syncMyAvatar', () => {
  beforeEach(() => {
    avatar.clearAvatars()
    for (const fn of Object.values(api)) fn.mockReset()
  })

  it('sends a picture changed on the phone and keeps the server version', async () => {
    avatar.setMyAvatar('data:image/jpeg;base64,AAA')
    api.apiPutAvatar.mockResolvedValue({ avatar_version: 42 })
    await avatar.syncMyAvatar('alice')
    expect(api.apiPutAvatar).toHaveBeenCalledWith('data:image/jpeg;base64,AAA')
    expect(api.apiGetMe).not.toHaveBeenCalled()
    expect(mine()).toEqual({ image: 'data:image/jpeg;base64,AAA', version: 42, dirty: false })
  })

  it('sends a removal', async () => {
    avatar.setMyAvatar(null)
    api.apiDeleteAvatar.mockResolvedValue({ avatar_version: null })
    await avatar.syncMyAvatar('alice')
    expect(api.apiDeleteAvatar).toHaveBeenCalled()
    expect(mine()).toEqual({ image: null, version: null, dirty: false })
  })

  it('adopts a newer picture from the server, and nothing when up to date', async () => {
    api.apiGetMe.mockResolvedValue({ avatar_version: 7 })
    api.apiUserAvatar.mockResolvedValue({ image: 'data:image/png;base64,BBB', version: 7 })
    await avatar.syncMyAvatar('alice')
    expect(api.apiUserAvatar).toHaveBeenCalledWith('alice')
    expect(mine()).toEqual({ image: 'data:image/png;base64,BBB', version: 7, dirty: false })

    api.apiUserAvatar.mockClear()
    await avatar.syncMyAvatar('alice')
    expect(api.apiUserAvatar).not.toHaveBeenCalled()
  })

  it('drops the picture removed on another phone', async () => {
    api.apiGetMe.mockResolvedValue({ avatar_version: 7 })
    api.apiUserAvatar.mockResolvedValue({ image: 'data:image/png;base64,BBB', version: 7 })
    await avatar.syncMyAvatar('alice')
    api.apiGetMe.mockResolvedValue({ avatar_version: null })
    await avatar.syncMyAvatar('alice')
    expect(mine()).toEqual({ image: null, version: null, dirty: false })
  })

  it('stays dirty when the server is unreachable', async () => {
    avatar.setMyAvatar('data:image/jpeg;base64,AAA')
    api.apiPutAvatar.mockRejectedValue(new TypeError('network'))
    await avatar.syncMyAvatar('alice')
    expect(mine().dirty).toBe(true)
  })

  it('rejects non-image, SVG, external URL, and oversized avatars', async () => {
    expect(avatar.isSafeAvatarDataUrl('data:image/jpeg;base64,AAA')).toBe(true)
    expect(avatar.isSafeAvatarDataUrl('https://evil.example/track.png')).toBe(false)
    expect(avatar.isSafeAvatarDataUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false)
    expect(avatar.isSafeAvatarDataUrl('javascript:alert(1)')).toBe(false)
    expect(avatar.isSafeAvatarDataUrl('data:image/jpeg;base64,' + 'A'.repeat(300_001))).toBe(false)

    avatar.setMyAvatar('https://evil.example/track.png')
    expect(mine().image).toBeNull()

    api.apiGetMe.mockResolvedValue({ avatar_version: 9 })
    api.apiUserAvatar.mockResolvedValue({ image: 'https://evil.example/track.png', version: 9 })
    await avatar.syncMyAvatar('alice')
    expect(mine().image).toBeNull()
  })
})
