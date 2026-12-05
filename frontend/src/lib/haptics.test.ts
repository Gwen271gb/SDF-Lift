import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  haptic,
  hapticDurationOf,
  hapticStrengthOf,
  hapticWaveform,
  isHapticCategoryOn,
  syncHapticSettings,
} from './haptics'
import { snapSliderValue } from './sliderControl'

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

  it('vibrates by default (all categories on, 70 %, 40 ms)', () => {
    syncHapticSettings({})
    haptic('tap')
    // web: duration scaled by strength (0.5 + 0.7)
    expect(vibrate).toHaveBeenCalledWith([48])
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

  it('duration slider sets the pulse length, pauses stay fixed', () => {
    syncHapticSettings({ hapticStrength: 50, hapticDurationMs: 40 })
    haptic('success')
    expect(vibrate).toHaveBeenCalledWith([40, 60, 64])
  })

  it('builds native waveforms with amplitude from the strength', () => {
    expect(hapticWaveform('tap', 100, 20)).toEqual({ pattern: [20], amplitude: 255 })
    expect(hapticWaveform('tap', 50, 20).amplitude).toBe(128)
    expect(hapticWaveform('heavy', 100, 20).amplitude).toBe(255)
  })

  it('seeds the strength from the legacy preset and clamps values', () => {
    expect(hapticStrengthOf({ hapticIntensity: 'light' })).toBe(40)
    expect(hapticStrengthOf({ hapticIntensity: 'light', hapticStrength: 90 })).toBe(90)
    expect(hapticStrengthOf({ hapticStrength: 500 })).toBe(100)
    expect(hapticDurationOf({ hapticDurationMs: 1 })).toBe(30)
  })

  it('reports category state (missing = on)', () => {
    expect(isHapticCategoryOn({}, 'buttons')).toBe(true)
    expect(isHapticCategoryOn({ hapticCategories: { buttons: false } }, 'buttons')).toBe(false)
  })
})

describe('slider snapping', () => {
  it('snaps to the step and clamps', () => {
    expect(snapSliderValue(72, 10, 100, 5)).toBe(70)
    expect(snapSliderValue(-4, 10, 100, 5)).toBe(10)
    expect(snapSliderValue(0.33, 0, 1, 0.1)).toBe(0.3)
  })
})
