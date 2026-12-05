/*
 * Adapted from AndroidX Compose Material 3 (Apache License 2.0):
 * compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/MaterialShapes.kt
 * Copyright The Android Open Source Project.
 *
 * The 35 Material 3 Expressive shapes, normalized to the unit square.
 */
import { CornerRounding as R, RoundedPolygon, type Point } from '@/theme/shapes/roundedPolygon'

interface PointNRound {
  o: Point
  r: R
}
const pnr = (x: number, y: number, r: R = R.Unrounded): PointNRound => ({ o: { x, y }, r })

const round15 = new R(0.15)
const round20 = new R(0.2)
const round30 = new R(0.3)
const round50 = new R(0.5)
const round100 = new R(1)

const toRad = (deg: number) => (deg / 360) * 2 * Math.PI
const angleDeg = (p: Point) => (Math.atan2(p.y, p.x) * 180) / Math.PI

function rotateDeg(p: Point, angle: number, c: Point): Point {
  const a = toRad(angle)
  const ox = p.x - c.x
  const oy = p.y - c.y
  return { x: ox * Math.cos(a) - oy * Math.sin(a) + c.x, y: ox * Math.sin(a) + oy * Math.cos(a) + c.y }
}

function doRepeat(points: PointNRound[], reps: number, center: Point, mirroring: boolean): PointNRound[] {
  if (mirroring) {
    const out: PointNRound[] = []
    const angles = points.map((p) => angleDeg({ x: p.o.x - center.x, y: p.o.y - center.y }))
    const distances = points.map((p) => Math.hypot(p.o.x - center.x, p.o.y - center.y))
    const actualReps = reps * 2
    const sectionAngle = 360 / actualReps
    for (let it = 0; it < actualReps; it++) {
      for (let index = 0; index < points.length; index++) {
        const i = it % 2 === 0 ? index : points.length - 1 - index
        if (i > 0 || it % 2 === 0) {
          const a = toRad(
            sectionAngle * it + (it % 2 === 0 ? angles[i] : sectionAngle - angles[i] + 2 * angles[0]),
          )
          out.push({
            o: { x: Math.cos(a) * distances[i] + center.x, y: Math.sin(a) * distances[i] + center.y },
            r: points[i].r,
          })
        }
      }
    }
    return out
  }
  const np = points.length
  return Array.from({ length: np * reps }, (_, it) => ({
    o: rotateDeg(points[it % np].o, (Math.floor(it / np) * 360) / reps, center),
    r: points[it % np].r,
  }))
}

function customPolygon(points: PointNRound[], reps: number, mirroring = false, center = { x: 0.5, y: 0.5 }) {
  const actual = doRepeat(points, reps, center, mirroring)
  return RoundedPolygon.fromVertices(
    actual.flatMap((p) => [p.o.x, p.o.y]),
    R.Unrounded,
    actual.map((p) => p.r),
    center,
  )
}

const BUILDERS = {
  circle: () => RoundedPolygon.circle(10),
  square: () => RoundedPolygon.rectangle(1, 1, round30),
  slanted: () => customPolygon([pnr(0.926, 0.97, new R(0.189, 0.811)), pnr(-0.021, 0.967, new R(0.187, 0.057))], 2),
  arch: () =>
    RoundedPolygon.regular(4, 1, R.Unrounded, [round100, round100, round20, round20]).rotated(-135),
  fan: () =>
    customPolygon(
      [pnr(1.004, 1, new R(0.148, 0.417)), pnr(0, 1, new R(0.151)), pnr(0, -0.003, new R(0.148)), pnr(0.978, 0.02, new R(0.803))],
      1,
    ),
  arrow: () =>
    customPolygon(
      [pnr(0.5, 0.892, new R(0.313)), pnr(-0.216, 1.05, new R(0.207)), pnr(0.499, -0.16, new R(0.215, 1)), pnr(1.225, 1.06, new R(0.211))],
      1,
    ),
  semiCircle: () => RoundedPolygon.rectangle(1.6, 1, R.Unrounded, [round20, round20, round100, round100]),
  oval: () => RoundedPolygon.circle().scaled(1, 0.64).rotated(-45),
  pill: () => customPolygon([pnr(0.961, 0.039, new R(0.426)), pnr(1.001, 0.428), pnr(1, 0.609, new R(1))], 2, true),
  triangle: () => RoundedPolygon.regular(3, 1, round20).rotated(-90),
  diamond: () => customPolygon([pnr(0.5, 1.096, new R(0.151, 0.524)), pnr(0.04, 0.5, new R(0.159))], 2),
  clamShell: () =>
    customPolygon([pnr(0.171, 0.841, new R(0.159)), pnr(-0.02, 0.5, new R(0.14)), pnr(0.17, 0.159, new R(0.159))], 2),
  pentagon: () =>
    customPolygon([pnr(0.5, -0.009, new R(0.172)), pnr(1.03, 0.365, new R(0.164)), pnr(0.828, 0.97, new R(0.169))], 1, true),
  gem: () =>
    customPolygon(
      [pnr(0.499, 1.023, new R(0.241, 0.778)), pnr(-0.005, 0.792, new R(0.208)), pnr(0.073, 0.258, new R(0.228)), pnr(0.433, 0, new R(0.491))],
      1,
      true,
    ),
  sunny: () => RoundedPolygon.star(8, 1, 0.8, round15),
  verySunny: () => customPolygon([pnr(0.5, 1.08, new R(0.085)), pnr(0.358, 0.843, new R(0.085))], 8),
  cookie4: () => customPolygon([pnr(1.237, 1.236, new R(0.258)), pnr(0.5, 0.918, new R(0.233))], 4),
  cookie6: () => customPolygon([pnr(0.723, 0.884, new R(0.394)), pnr(0.5, 1.099, new R(0.398))], 6),
  cookie7: () => RoundedPolygon.star(7, 1, 0.75, round50).rotated(-90),
  cookie9: () => RoundedPolygon.star(9, 1, 0.8, round50).rotated(-90),
  cookie12: () => RoundedPolygon.star(12, 1, 0.8, round50).rotated(-90),
  ghostish: () =>
    customPolygon(
      [pnr(0.5, 0, new R(1)), pnr(1, 0, new R(1)), pnr(1, 1.14, new R(0.254, 0.106)), pnr(0.575, 0.906, new R(0.253))],
      1,
      true,
    ),
  clover4: () => customPolygon([pnr(0.5, 0.074), pnr(0.725, -0.099, new R(0.476))], 4, true),
  clover8: () => customPolygon([pnr(0.5, 0.036), pnr(0.758, -0.101, new R(0.209))], 8),
  burst: () => customPolygon([pnr(0.5, -0.006, new R(0.006)), pnr(0.592, 0.158, new R(0.006))], 12),
  softBurst: () => customPolygon([pnr(0.193, 0.277, new R(0.053)), pnr(0.176, 0.055, new R(0.053))], 10),
  boom: () => customPolygon([pnr(0.457, 0.296, new R(0.007)), pnr(0.5, -0.051, new R(0.007))], 15),
  softBoom: () =>
    customPolygon(
      [pnr(0.733, 0.454), pnr(0.839, 0.437, new R(0.532)), pnr(0.949, 0.449, new R(0.439, 1)), pnr(0.998, 0.478, new R(0.174))],
      16,
      true,
    ),
  flower: () =>
    customPolygon([pnr(0.37, 0.187), pnr(0.416, 0.049, new R(0.381)), pnr(0.479, 0.001, new R(0.095))], 8, true),
  puffy: () =>
    customPolygon(
      [
        pnr(0.5, 0.053),
        pnr(0.545, -0.04, new R(0.405)),
        pnr(0.67, -0.035, new R(0.426)),
        pnr(0.717, 0.066, new R(0.574)),
        pnr(0.722, 0.128),
        pnr(0.777, 0.002, new R(0.36)),
        pnr(0.914, 0.149, new R(0.66)),
        pnr(0.926, 0.289, new R(0.66)),
        pnr(0.881, 0.346),
        pnr(0.94, 0.344, new R(0.126)),
        pnr(1.003, 0.437, new R(0.255)),
      ],
      2,
      true,
    ).scaled(1, 0.742),
  puffyDiamond: () =>
    customPolygon([pnr(0.87, 0.13, new R(0.146)), pnr(0.818, 0.357), pnr(1, 0.332, new R(0.853))], 4, true),
  pixelCircle: () =>
    customPolygon(
      [
        pnr(0.5, 0),
        pnr(0.704, 0),
        pnr(0.704, 0.065),
        pnr(0.843, 0.065),
        pnr(0.843, 0.148),
        pnr(0.926, 0.148),
        pnr(0.926, 0.296),
        pnr(1, 0.296),
      ],
      2,
      true,
    ),
  pixelTriangle: () =>
    customPolygon(
      [
        pnr(0.11, 0.5),
        pnr(0.113, 0),
        pnr(0.287, 0),
        pnr(0.287, 0.087),
        pnr(0.421, 0.087),
        pnr(0.421, 0.17),
        pnr(0.56, 0.17),
        pnr(0.56, 0.265),
        pnr(0.674, 0.265),
        pnr(0.675, 0.344),
        pnr(0.789, 0.344),
        pnr(0.789, 0.439),
        pnr(0.888, 0.439),
      ],
      1,
      true,
    ),
  bun: () =>
    customPolygon([pnr(0.796, 0.5), pnr(0.853, 0.518, new R(1)), pnr(0.992, 0.631, new R(1)), pnr(0.968, 1, new R(1))], 2, true),
  heart: () =>
    customPolygon(
      [pnr(0.5, 0.268, new R(0.016)), pnr(0.792, -0.066, new R(0.958)), pnr(1.064, 0.276, new R(1)), pnr(0.501, 0.946, new R(0.129))],
      1,
      true,
    ),
} as const

export type MaterialShapeName = keyof typeof BUILDERS
export const MATERIAL_SHAPE_NAMES = Object.keys(BUILDERS) as MaterialShapeName[]

const cache = new Map<MaterialShapeName, RoundedPolygon>()

/** A Material shape normalized to the unit square (like `MaterialShapes.X`). */
export function materialShape(name: MaterialShapeName): RoundedPolygon {
  let shape = cache.get(name)
  if (!shape) {
    shape = BUILDERS[name]().normalized()
    cache.set(name, shape)
  }
  return shape
}

/** SVG path of a Material shape in a `size` × `size` box (unit box by default). */
export function materialShapePath(name: MaterialShapeName, size = 1): string {
  return materialShape(name).toSvgPath(size, size)
}
