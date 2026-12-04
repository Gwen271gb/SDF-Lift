import { describe, expect, it } from 'vitest'
import {
  getGroupPosition,
  isLastInGroup,
  linkWithNext,
  nextInGroupIndex,
  normalizeSupersets,
  supersetMapFromItems,
  templateSupersetItems,
  unlinkAt,
} from './superset'

const mk = (...ids: Array<string | undefined>) =>
  ids.map((supersetId, i) => ({ exerciseId: `e${i}`, supersetId }))
const ids = (items: Array<{ supersetId?: string }>) => items.map((i) => i.supersetId)

describe('superset helpers', () => {
  it('links with next and merges groups', () => {
    const a = linkWithNext(mk(undefined, undefined, undefined), 0, () => 'x')
    expect(ids(a)).toEqual(['x', 'x', undefined])
    const b = linkWithNext(a, 1, () => 'y')
    expect(ids(b)).toEqual(['x', 'x', 'x'])
  })

  it('ignores link on last item', () => {
    const items = mk(undefined, undefined)
    expect(linkWithNext(items, 1)).toBe(items)
  })

  it('unlink dissolves pairs and keeps groups of 2+', () => {
    expect(ids(unlinkAt(mk('x', 'x'), 0))).toEqual([undefined, undefined])
    expect(ids(unlinkAt(mk('x', 'x', 'x'), 2))).toEqual(['x', 'x', undefined])
  })

  it('unlinking a middle item splits into dissolved singles', () => {
    expect(ids(unlinkAt(mk('x', 'x', 'x'), 1))).toEqual([undefined, undefined, undefined])
  })

  it('normalize drops orphans and non contiguous groups', () => {
    expect(ids(normalizeSupersets(mk('x', undefined, 'x', 'y')))).toEqual([
      undefined, undefined, undefined, undefined,
    ])
    expect(ids(normalizeSupersets(mk(undefined, 'x', 'x')))).toEqual([undefined, 'x', 'x'])
  })

  it('positions and isLastInGroup', () => {
    const items = mk(undefined, 'x', 'x', 'x', undefined)
    expect([0, 1, 2, 3, 4].map((i) => getGroupPosition(items, i))).toEqual([
      'single', 'first', 'middle', 'last', 'single',
    ])
    expect([0, 1, 2, 3, 4].map((i) => isLastInGroup(items, i))).toEqual([
      true, false, false, true, true,
    ])
    expect(nextInGroupIndex(items, 1)).toBe(2)
    expect(nextInGroupIndex(items, 3)).toBe(-1)
  })

  it('template map round trip; legacy templates unchanged', () => {
    expect(supersetMapFromItems(templateSupersetItems(['a', 'b'], undefined))).toBeUndefined()
    const items = templateSupersetItems(['a', 'b', 'c'], { a: 'x', b: 'x' })
    expect(supersetMapFromItems(items)).toEqual({ a: 'x', b: 'x' })
  })
})
