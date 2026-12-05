/*
 * Adapted from AndroidX graphics-shapes (Apache License 2.0):
 * graphics/graphics-shapes/src/commonMain/kotlin/androidx/graphics/shapes/
 *   Cubic.kt, CornerRounding.kt, RoundedPolygon.kt, Shapes.kt, Utils.kt, Point.kt
 * Copyright The Android Open Source Project.
 *
 * Only what is needed to build the Material shapes and render them as SVG
 * paths (no feature mapping / morphing).
 */

export interface Point {
  x: number
  y: number
}

const DistanceEpsilon = 1e-4
const P = (x: number, y: number): Point => ({ x, y })
const add = (a: Point, b: Point) => P(a.x + b.x, a.y + b.y)
const sub = (a: Point, b: Point) => P(a.x - b.x, a.y - b.y)
const mul = (a: Point, k: number) => P(a.x * k, a.y * k)
const div = (a: Point, k: number) => P(a.x / k, a.y / k)
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y
const len = (a: Point) => Math.sqrt(a.x * a.x + a.y * a.y)
const rotate90 = (a: Point) => P(-a.y, a.x)
const lerp = (a: number, b: number, t: number) => (1 - t) * a + t * b
const lerpP = (a: Point, b: Point, t: number) => P(lerp(a.x, b.x, t), lerp(a.y, b.y, t))
function direction(a: Point): Point {
  const d = len(a)
  if (!(d > 0)) throw new Error("Can't get the direction of a 0-length vector")
  return div(a, d)
}
const radialToCartesian = (radius: number, angle: number, center = P(0, 0)) =>
  add(mul(P(Math.cos(angle), Math.sin(angle)), radius), center)

export class CornerRounding {
  static readonly Unrounded = new CornerRounding()
  constructor(
    readonly radius = 0,
    readonly smoothing = 0,
  ) {}
}

/** Cubic Bézier: [a0x, a0y, c0x, c0y, c1x, c1y, a1x, a1y]. */
export class Cubic {
  constructor(readonly p: number[]) {}
  static of(a0: Point, c0: Point, c1: Point, a1: Point) {
    return new Cubic([a0.x, a0.y, c0.x, c0.y, c1.x, c1.y, a1.x, a1.y])
  }
  get a0() {
    return P(this.p[0], this.p[1])
  }
  get a1() {
    return P(this.p[6], this.p[7])
  }
  static straightLine(x0: number, y0: number, x1: number, y1: number) {
    return new Cubic([x0, y0, lerp(x0, x1, 1 / 3), lerp(y0, y1, 1 / 3), lerp(x0, x1, 2 / 3), lerp(y0, y1, 2 / 3), x1, y1])
  }
  static circularArc(cx: number, cy: number, x0: number, y0: number, x1: number, y1: number) {
    const p0d = direction(P(x0 - cx, y0 - cy))
    const p1d = direction(P(x1 - cx, y1 - cy))
    const r0 = rotate90(p0d)
    const r1 = rotate90(p1d)
    const clockwise = dot(r0, P(x1 - cx, y1 - cy)) >= 0
    const cosa = dot(p0d, p1d)
    if (cosa > 0.999) return Cubic.straightLine(x0, y0, x1, y1)
    const k =
      ((len(P(x0 - cx, y0 - cy)) * 4) / 3) *
      ((Math.sqrt(2 * (1 - cosa)) - Math.sqrt(1 - cosa * cosa)) / (1 - cosa)) *
      (clockwise ? 1 : -1)
    return new Cubic([x0, y0, x0 + r0.x * k, y0 + r0.y * k, x1 - r1.x * k, y1 - r1.y * k, x1, y1])
  }
  zeroLength() {
    return Math.abs(this.p[0] - this.p[6]) < DistanceEpsilon && Math.abs(this.p[1] - this.p[7]) < DistanceEpsilon
  }
  pointOnCurve(t: number): Point {
    const u = 1 - t
    const [a0x, a0y, c0x, c0y, c1x, c1y, a1x, a1y] = this.p
    return P(
      a0x * u * u * u + c0x * 3 * t * u * u + c1x * 3 * t * t * u + a1x * t * t * t,
      a0y * u * u * u + c0y * 3 * t * u * u + c1y * 3 * t * t * u + a1y * t * t * t,
    )
  }
  split(t: number): [Cubic, Cubic] {
    const u = 1 - t
    const [a0x, a0y, c0x, c0y, c1x, c1y, a1x, a1y] = this.p
    const m = this.pointOnCurve(t)
    return [
      new Cubic([a0x, a0y, a0x * u + c0x * t, a0y * u + c0y * t, a0x * u * u + c0x * 2 * u * t + c1x * t * t, a0y * u * u + c0y * 2 * u * t + c1y * t * t, m.x, m.y]),
      new Cubic([m.x, m.y, c0x * u * u + c1x * 2 * u * t + a1x * t * t, c0y * u * u + c1y * 2 * u * t + a1y * t * t, c1x * u + a1x * t, c1y * u + a1y * t, a1x, a1y]),
    ]
  }
  reverse() {
    const [a0x, a0y, c0x, c0y, c1x, c1y, a1x, a1y] = this.p
    return new Cubic([a1x, a1y, c1x, c1y, c0x, c0y, a0x, a0y])
  }
  transformed(f: (p: Point) => Point) {
    const out: number[] = []
    for (let i = 0; i < 8; i += 2) {
      const q = f(P(this.p[i], this.p[i + 1]))
      out.push(q.x, q.y)
    }
    return new Cubic(out)
  }
  /** Approximate bounds (anchors + controls), as RoundedPolygon.normalized() uses. */
  bounds(): [number, number, number, number] {
    const xs = [this.p[0], this.p[2], this.p[4], this.p[6]]
    const ys = [this.p[1], this.p[3], this.p[5], this.p[7]]
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
  }
}

class RoundedCorner {
  d1 = P(0, 0)
  d2 = P(0, 0)
  cornerRadius = 0
  smoothing = 0
  cosAngle = 0
  sinAngle = 0
  expectedRoundCut = 0

  constructor(
    readonly p0: Point,
    readonly p1: Point,
    readonly p2: Point,
    rounding: CornerRounding,
  ) {
    const v01 = sub(p0, p1)
    const v21 = sub(p2, p1)
    const d01 = len(v01)
    const d21 = len(v21)
    if (d01 > 0 && d21 > 0) {
      this.d1 = div(v01, d01)
      this.d2 = div(v21, d21)
      this.cornerRadius = rounding.radius
      this.smoothing = rounding.smoothing
      this.cosAngle = dot(this.d1, this.d2)
      this.sinAngle = Math.sqrt(1 - this.cosAngle * this.cosAngle)
      this.expectedRoundCut =
        this.sinAngle > 1e-3 ? (this.cornerRadius * (this.cosAngle + 1)) / this.sinAngle : 0
    }
  }

  get expectedCut() {
    return (1 + this.smoothing) * this.expectedRoundCut
  }

  getCubics(allowedCut0: number, allowedCut1 = allowedCut0): Cubic[] {
    const allowedCut = Math.min(allowedCut0, allowedCut1)
    const { p0, p1, p2, d1, d2 } = this
    if (
      this.expectedRoundCut < DistanceEpsilon ||
      allowedCut < DistanceEpsilon ||
      this.cornerRadius < DistanceEpsilon
    ) {
      return [Cubic.straightLine(p1.x, p1.y, p1.x, p1.y)]
    }
    const actualRoundCut = Math.min(allowedCut, this.expectedRoundCut)
    const s0 = this.actualSmoothing(allowedCut0)
    const s1 = this.actualSmoothing(allowedCut1)
    const actualR = (this.cornerRadius * actualRoundCut) / this.expectedRoundCut
    const centerDistance = Math.sqrt(actualR * actualR + actualRoundCut * actualRoundCut)
    const center = add(p1, mul(direction(div(add(d1, d2), 2)), centerDistance))
    const ci0 = add(p1, mul(d1, actualRoundCut))
    const ci2 = add(p1, mul(d2, actualRoundCut))
    const flanking0 = this.flankingCurve(actualRoundCut, s0, p1, p0, ci0, ci2, center, actualR)
    const flanking2 = this.flankingCurve(actualRoundCut, s1, p1, p2, ci2, ci0, center, actualR).reverse()
    return [
      flanking0,
      Cubic.circularArc(center.x, center.y, flanking0.p[6], flanking0.p[7], flanking2.p[0], flanking2.p[1]),
      flanking2,
    ]
  }

  private actualSmoothing(allowedCut: number) {
    if (allowedCut > this.expectedCut) return this.smoothing
    if (allowedCut > this.expectedRoundCut)
      return (this.smoothing * (allowedCut - this.expectedRoundCut)) / (this.expectedCut - this.expectedRoundCut)
    return 0
  }

  private flankingCurve(
    roundCut: number,
    smoothing: number,
    corner: Point,
    sideStart: Point,
    circleIntersection: Point,
    otherCircleIntersection: Point,
    circleCenter: Point,
    r: number,
  ): Cubic {
    const sideDirection = direction(sub(sideStart, corner))
    const curveStart = add(corner, mul(sideDirection, roundCut * (1 + smoothing)))
    const p = lerpP(circleIntersection, div(add(circleIntersection, otherCircleIntersection), 2), smoothing)
    const curveEnd = add(circleCenter, mul(direction(sub(p, circleCenter)), r))
    const circleTangent = rotate90(sub(curveEnd, circleCenter))
    const anchorEnd = lineIntersection(sideStart, sideDirection, curveEnd, circleTangent) ?? circleIntersection
    const anchorStart = div(add(curveStart, mul(anchorEnd, 2)), 3)
    return Cubic.of(curveStart, anchorStart, anchorEnd, curveEnd)
  }
}

function lineIntersection(p0: Point, d0: Point, p1: Point, d1: Point): Point | null {
  const rotatedD1 = rotate90(d1)
  const den = dot(d0, rotatedD1)
  if (Math.abs(den) < DistanceEpsilon) return null
  const num = dot(sub(p1, p0), rotatedD1)
  if (Math.abs(den) < DistanceEpsilon * Math.abs(num)) return null
  return add(p0, mul(d0, num / den))
}

/** A closed shape made of cubic Bézier curves. */
export class RoundedPolygon {
  constructor(
    readonly cubics: Cubic[],
    readonly center: Point,
  ) {}

  /** RoundedPolygon(vertices, rounding, perVertexRounding, centerX, centerY) */
  static fromVertices(
    vertices: number[],
    rounding: CornerRounding = CornerRounding.Unrounded,
    perVertexRounding: CornerRounding[] | null = null,
    center?: Point,
  ): RoundedPolygon {
    const n = vertices.length / 2
    const v = (i: number) => P(vertices[i * 2], vertices[i * 2 + 1])
    const corners: RoundedCorner[] = []
    for (let i = 0; i < n; i++) {
      corners.push(new RoundedCorner(v((i + n - 1) % n), v(i), v((i + 1) % n), perVertexRounding?.[i] ?? rounding))
    }
    const cutAdjusts = corners.map((c, ix) => {
      const next = corners[(ix + 1) % n]
      const expectedRoundCut = c.expectedRoundCut + next.expectedRoundCut
      const expectedCut = c.expectedCut + next.expectedCut
      const sideSize = len(sub(v(ix), v((ix + 1) % n)))
      if (expectedRoundCut > sideSize) return [sideSize / expectedRoundCut, 0]
      if (expectedCut > sideSize) return [1, (sideSize - expectedRoundCut) / (expectedCut - expectedRoundCut)]
      return [1, 1]
    })
    const cornerCubics: Cubic[][] = corners.map((c, i) => {
      const allowed = [0, 1].map((delta) => {
        const [roundCutRatio, cutRatio] = cutAdjusts[(i + n - 1 + delta) % n]
        return c.expectedRoundCut * roundCutRatio + (c.expectedCut - c.expectedRoundCut) * cutRatio
      })
      return c.getCubics(allowed[0], allowed[1])
    })
    // Features in order: corner i, then edge i -> i+1
    const features: Cubic[][] = []
    for (let i = 0; i < n; i++) {
      const cur = cornerCubics[i]
      const next = cornerCubics[(i + 1) % n]
      const last = cur[cur.length - 1]
      features.push(cur)
      features.push([Cubic.straightLine(last.p[6], last.p[7], next[0].p[0], next[0].p[1])])
    }
    let c = center
    if (!c) {
      let sx = 0
      let sy = 0
      for (let i = 0; i < n; i++) {
        sx += vertices[i * 2]
        sy += vertices[i * 2 + 1]
      }
      c = P(sx / n, sy / n)
    }
    return new RoundedPolygon(buildCubics(features), c)
  }

  /** RoundedPolygon(numVertices, radius, centerX, centerY, rounding, perVertexRounding) */
  static regular(numVertices: number, radius = 1, rounding = CornerRounding.Unrounded, perVertexRounding: CornerRounding[] | null = null) {
    const vertices: number[] = []
    for (let i = 0; i < numVertices; i++) {
      const p = radialToCartesian(radius, ((Math.PI / numVertices) * 2 * i))
      vertices.push(p.x, p.y)
    }
    return RoundedPolygon.fromVertices(vertices, rounding, perVertexRounding, P(0, 0))
  }

  static circle(numVertices = 8, radius = 1) {
    const theta = Math.PI / numVertices
    return RoundedPolygon.regular(numVertices, radius / Math.cos(theta), new CornerRounding(radius))
  }

  static rectangle(width = 2, height = 2, rounding = CornerRounding.Unrounded, perVertexRounding: CornerRounding[] | null = null) {
    const l = -width / 2
    const t = -height / 2
    const r = width / 2
    const b = height / 2
    return RoundedPolygon.fromVertices([r, b, l, b, l, t, r, t], rounding, perVertexRounding, P(0, 0))
  }

  static star(numVerticesPerRadius: number, radius = 1, innerRadius = 0.5, rounding = CornerRounding.Unrounded) {
    const vertices: number[] = []
    for (let i = 0; i < numVerticesPerRadius; i++) {
      let p = radialToCartesian(radius, (Math.PI / numVerticesPerRadius) * 2 * i)
      vertices.push(p.x, p.y)
      p = radialToCartesian(innerRadius, (Math.PI / numVerticesPerRadius) * (2 * i + 1))
      vertices.push(p.x, p.y)
    }
    return RoundedPolygon.fromVertices(vertices, rounding, null, P(0, 0))
  }

  transformed(f: (p: Point) => Point) {
    return new RoundedPolygon(
      this.cubics.map((c) => c.transformed(f)),
      f(this.center),
    )
  }

  /** Rotation around the origin (Compose Matrix.rotateZ). */
  rotated(degrees: number) {
    const a = (degrees * Math.PI) / 180
    const cos = Math.cos(a)
    const sin = Math.sin(a)
    return this.transformed((p) => P(p.x * cos - p.y * sin, p.x * sin + p.y * cos))
  }

  scaled(sx: number, sy: number) {
    return this.transformed((p) => P(p.x * sx, p.y * sy))
  }

  /** Fits the shape in the unit square [0, 1], centered, keeping its aspect ratio. */
  normalized() {
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const c of this.cubics) {
      const [a, b, cc, d] = c.bounds()
      minX = Math.min(minX, a)
      minY = Math.min(minY, b)
      maxX = Math.max(maxX, cc)
      maxY = Math.max(maxY, d)
    }
    const w = maxX - minX
    const h = maxY - minY
    const side = Math.max(w, h)
    const ox = (side - w) / 2 - minX
    const oy = (side - h) / 2 - minY
    return this.transformed((p) => P((p.x + ox) / side, (p.y + oy) / side))
  }

  /** SVG path data, scaled to `width` × `height`. */
  toSvgPath(width = 1, height = width, precision = 4): string {
    const f = (v: number) => +v.toFixed(precision)
    const [first] = this.cubics
    let d = `M${f(first.p[0] * width)} ${f(first.p[1] * height)}`
    for (const c of this.cubics) {
      d += `C${f(c.p[2] * width)} ${f(c.p[3] * height)} ${f(c.p[4] * width)} ${f(c.p[5] * height)} ${f(c.p[6] * width)} ${f(c.p[7] * height)}`
    }
    return d + 'Z'
  }
}

/** RoundedPolygon.cubics: features flattened, first corner split so the path starts mid-corner. */
function buildCubics(features: Cubic[][]): Cubic[] {
  const out: Cubic[] = []
  let firstCubic: Cubic | null = null
  let lastCubic: Cubic | null = null
  let splitStart: Cubic[] | null = null
  let splitEnd: Cubic[] | null = null
  if (features.length > 0 && features[0].length === 3) {
    const [s, e] = features[0][1].split(0.5)
    splitStart = [features[0][0], s]
    splitEnd = [e, features[0][2]]
  }
  for (let i = 0; i <= features.length; i++) {
    let fc: Cubic[]
    if (i === 0 && splitEnd) fc = splitEnd
    else if (i === features.length) {
      if (splitStart) fc = splitStart
      else break
    } else fc = features[i]
    for (const cubic of fc) {
      if (!cubic.zeroLength()) {
        if (lastCubic) out.push(lastCubic)
        lastCubic = cubic
        if (!firstCubic) firstCubic = cubic
      } else if (lastCubic) {
        const p: number[] = [...lastCubic.p]
        p[6] = cubic.p[0]
        p[7] = cubic.p[1]
        lastCubic = new Cubic(p)
      }
    }
  }
  if (lastCubic && firstCubic) {
    const p = [...lastCubic.p]
    p[6] = firstCubic.p[0]
    p[7] = firstCubic.p[1]
    out.push(new Cubic(p))
  }
  return out
}
