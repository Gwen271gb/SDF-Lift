import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { haptic, isHapticCategoryOn, syncHapticSettings } from './haptics'

describe('haptics settings', () => {
  const vibrate = vi.fn()

  beforeEach(() => {
    vibrate.mockReset()
    vi.stubGlobal('navigator', { vibrate })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    syncHapticSettings({})
  })

  it('vibrates by default (all categories on, medium)', () => {
    syncHapticSettings({})
    haptic('tap')
    expect(vibrate).toHaveBeenCalledWith([8])
  })

  it('skips a disabled category but keeps the others', () => {
    syncHapticSettings({ hapticCategories: { setCheck: false } })
    haptic('success', 'setCheck')
    expect(vibrate).not.toHaveBeenCalled()
    haptic('success', 'workoutFinish')
    expect(vibrate).toHaveBeenCalledTimes(1)
  })

  it('maps kinds to their default category', () => {
    syncHapticSettings({ hapticCategories: { destructive: false } })
    haptic('warning')
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('master switch turns everything off', () => {
    syncHapticSettings({ hapticsEnabled: false })
    haptic('heavy')
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('scales vibrations, not pauses, with the intensity', () => {
    syncHapticSettings({ hapticIntensity: 'strong' })
    haptic('success')
    expect(vibrate).toHaveBeenCalledWith([25, 50, 43])
    syncHapticSettings({ hapticIntensity: 'light' })
    haptic('tap')
    expect(vibrate).toHaveBeenLastCalledWith([4])
  })

  it('reports category state (missing = on)', () => {
    expect(isHapticCategoryOn({}, 'buttons')).toBe(true)
    expect(isHapticCategoryOn({ hapticCategories: { buttons: false } }, 'buttons')).toBe(false)
  })
})
