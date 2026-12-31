import { afterEach, describe, expect, it, vi } from 'vitest'
import { isTabOutdated, watchOtherTabs } from './otherTab'

function fakeTab(focused: boolean) {
  const win = new EventTarget()
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible', hasFocus: () => focused })
  const reload = vi.fn()
  vi.stubGlobal('window', Object.assign(win, { location: { reload } }))
  vi.stubGlobal('document', doc)
  const saveElsewhere = (key: string, newValue: string | null) =>
    win.dispatchEvent(Object.assign(new Event('storage'), { key, newValue }))
  return { win, reload, saveElsewhere }
}

describe('watchOtherTabs', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('stops an unused tab after a save elsewhere and reloads it on return', () => {
    const { win, reload, saveElsewhere } = fakeTab(false)
    const stop = watchOtherTabs('app')
    win.dispatchEvent(new Event('focus'))
    expect(reload).not.toHaveBeenCalled()
    saveElsewhere('app', '{}')
    expect(isTabOutdated()).toBe(true)
    win.dispatchEvent(new Event('focus'))
    expect(reload).toHaveBeenCalledOnce()
    stop()
  })

  it('leaves the tab in use and other keys alone', () => {
    const used = fakeTab(true)
    const stop = watchOtherTabs('app')
    used.saveElsewhere('app', '{}')
    expect(isTabOutdated()).toBe(false)
    stop()
    const unused = fakeTab(false)
    watchOtherTabs('app')
    unused.saveElsewhere('other', '{}')
    expect(isTabOutdated()).toBe(false)
  })

  it('also stops after an erase, a sign-in or a sign-out elsewhere', () => {
    for (const key of ['app', 'sdf_lift_auth_v1']) {
      const { saveElsewhere } = fakeTab(false)
      const stop = watchOtherTabs('app')
      saveElsewhere(key, null)
      expect(isTabOutdated()).toBe(true)
      stop()
    }
  })
})
