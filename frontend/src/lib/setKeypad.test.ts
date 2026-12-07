import { describe, expect, it } from 'vitest'
import {
  formatKeypadValue,
  nextKeypadTarget,
  parseKeypadText,
  pressKeypadKey,
  stepKeypadValue,
  type KeypadKey,
  type KeypadText,
} from './setKeypad'

const type = (start: KeypadText, keys: KeypadKey[], field: 'weight' | 'reps' = 'weight') =>
  keys.reduce((s, k) => pressKeypadKey(s, k, field), start)

describe('pressKeypadKey', () => {
  it('replaces the whole value on the first key, then appends', () => {
    expect(type({ text: '125', fresh: true }, ['1', '3', '0']).text).toBe('130')
  })
  it('handles the decimal comma (weight only, once, 2 decimals)', () => {
    expect(type({ text: '60', fresh: true }, ['6', '2', ',', '5']).text).toBe('62,5')
    expect(type({ text: '', fresh: false }, [',', '5']).text).toBe('0,5')
    expect(type({ text: '1', fresh: false }, [',', ',', '2', '5', '7']).text).toBe('1,25')
    expect(type({ text: '8', fresh: true }, ['1', ',', '2'], 'reps').text).toBe('12')
  })
  it('limits the length and drops a leading zero', () => {
    expect(type({ text: '', fresh: false }, ['0', '5']).text).toBe('5')
    expect(type({ text: '', fresh: false }, ['9', '9', '9', '9', '9']).text).toBe('9999')
    expect(type({ text: '', fresh: false }, ['1', '2', '3', '4'], 'reps').text).toBe('123')
  })
  it('backspace clears a fresh value, else removes the last character', () => {
    expect(type({ text: '125', fresh: true }, ['back']).text).toBe('')
    expect(type({ text: '125', fresh: false }, ['back']).text).toBe('12')
  })
})

describe('values', () => {
  it('parses and formats with a comma', () => {
    expect(parseKeypadText('62,5')).toBe(62.5)
    expect(parseKeypadText('')).toBeNull()
    expect(formatKeypadValue(62.5)).toBe('62,5')
    expect(formatKeypadValue(100)).toBe('100')
  })
  it('steps without going below 0 or float noise', () => {
    expect(stepKeypadValue(62.5, 2.5)).toBe(65)
    expect(stepKeypadValue(0.1, 0.2)).toBe(0.3)
    expect(stepKeypadValue(1, -2.5)).toBe(0)
  })
})

describe('nextKeypadTarget', () => {
  const entries = [
    { exerciseId: 'a', sets: [{ id: 'a1' }, { id: 'a2' }] },
    { exerciseId: 'b', sets: [{ id: 'b1' }] },
  ]
  it('goes weight -> reps -> next set -> next exercise -> end', () => {
    expect(nextKeypadTarget(entries, { exerciseId: 'a', setId: 'a1', field: 'weight' })).toEqual({ exerciseId: 'a', setId: 'a1', field: 'reps' })
    expect(nextKeypadTarget(entries, { exerciseId: 'a', setId: 'a1', field: 'reps' })).toEqual({ exerciseId: 'a', setId: 'a2', field: 'weight' })
    expect(nextKeypadTarget(entries, { exerciseId: 'a', setId: 'a2', field: 'reps' })).toEqual({ exerciseId: 'b', setId: 'b1', field: 'weight' })
    expect(nextKeypadTarget(entries, { exerciseId: 'b', setId: 'b1', field: 'reps' })).toBeNull()
  })
})
