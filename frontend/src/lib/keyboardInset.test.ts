import { describe, expect, it } from 'vitest'
import { keyboardInsetOf } from './keyboardInset'

describe('keyboardInsetOf', () => {
  it('returns the covered height when the keyboard overlays the page', () => {
    expect(keyboardInsetOf(844, { height: 504, offsetTop: 0, scale: 1 })).toBe(340)
  })
  it('returns 0 once the window has shrunk too', () => {
    expect(keyboardInsetOf(504, { height: 504, offsetTop: 0, scale: 1 })).toBe(0)
  })
  it('subtracts the part the browser already scrolled', () => {
    expect(keyboardInsetOf(844, { height: 504, offsetTop: 100, scale: 1 })).toBe(240)
  })
  it('ignores browser bars and zoom', () => {
    expect(keyboardInsetOf(844, { height: 790, offsetTop: 0, scale: 1 })).toBe(0)
    expect(keyboardInsetOf(844, { height: 422, offsetTop: 0, scale: 2 })).toBe(0)
  })
})