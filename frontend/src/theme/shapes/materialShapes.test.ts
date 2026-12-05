import { describe, expect, it } from 'vitest'
import { MATERIAL_SHAPE_NAMES, materialShape, materialShapePath } from '@/theme/shapes/materialShapes'

describe('Material shapes (port of androidx MaterialShapes)', () => {
  it('builds the 35 official shapes', () => {
    expect(MATERIAL_SHAPE_NAMES).toHaveLength(35)
  })

  it.each(MATERIAL_SHAPE_NAMES)('%s is normalized to the unit square and closed', (name) => {
    const shape = materialShape(name)
    const pts = shape.cubics.flatMap((c) => c.p)
    expect(Math.min(...pts)).toBeGreaterThanOrEqual(-1e-6)
    expect(Math.max(...pts)).toBeLessThanOrEqual(1 + 1e-6)
    const first = shape.cubics[0]
    const last = shape.cubics[shape.cubics.length - 1]
    expect(last.p[6]).toBeCloseTo(first.p[0], 5)
    expect(last.p[7]).toBeCloseTo(first.p[1], 5)
    expect(materialShapePath(name, 100)).toMatch(/^M[\d.\-]+ [\d.\-]+(C[\d.\-\s]+)+Z$/)
  })
})
