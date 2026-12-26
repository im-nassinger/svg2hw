import { describe, expect, it } from 'vitest'
import { flattenSubpath } from './flatten'
import type { Matrix, Seg } from './geom'
import { clipLoopToBand, clipLoopToConvexPolygon, convexPolygonOf } from './halfPlaneClip'
import { parsePath } from './pathParser'

const IDENTITY_FRAME: Matrix = [1, 0, 0, 1, 0, 0]

function loopOf(d: string): Seg[] {
  return parsePath(d).subpaths[0].segs
}

function areaOf(loop: Seg[]) {
  const polyline = flattenSubpath({ segs: loop, closed: true }, 1e-4)
  const points = polyline?.points ?? []
  let doubled = 0
  for (let index = 0; index < points.length; index++) {
    const a = points[index]
    const b = points[(index + 1) % points.length]
    doubled += a.x * b.y - b.x * a.y
  }
  return Math.abs(doubled / 2)
}

// A circle of radius 10 around the origin, as four arcs.
const CIRCLE = 'M10 0A10 10 0 0 1 0 10A10 10 0 0 1 -10 0A10 10 0 0 1 0 -10A10 10 0 0 1 10 0Z'

describe('clipLoopToBand', () => {
  it('keeps the curves and cuts a circle along a straight line', () => {
    const clipped = clipLoopToBand(loopOf(CIRCLE), IDENTITY_FRAME, 0, Infinity)
    for (const segment of clipped) expect(segment.p0.x).toBeGreaterThanOrEqual(-1e-9)
    expect(clipped.some((segment) => segment.c1)).toBe(true)
    // Half the circle; the arcs are cubic approximations, so allow a little.
    expect(areaOf(clipped)).toBeCloseTo((Math.PI * 100) / 2, 0)
  })

  it('cuts a band out of the middle', () => {
    const clipped = clipLoopToBand(loopOf('M0 0H100V50H0Z'), IDENTITY_FRAME, 20, 30)
    expect(areaOf(clipped)).toBeCloseTo(500, 6)
    const xs = clipped.map((segment) => segment.p0.x)
    expect(Math.min(...xs)).toBeCloseTo(20, 9)
    expect(Math.max(...xs)).toBeCloseTo(30, 9)
  })

  it('keeps the even-odd area of a shape that crosses the line several times', () => {
    // A comb with three teeth pointing left across x = 10.
    const comb = 'M20 0H30V70H20V60H0V50H20V40H0V30H20V20H0V10H20Z'
    const clipped = clipLoopToBand(loopOf(comb), IDENTITY_FRAME, -Infinity, 10)
    expect(areaOf(clipped)).toBeCloseTo(3 * 10 * 10, 6)
  })

  it('follows a skewed frame', () => {
    // Frame x = x + y: the band is the diagonal strip 0 <= x + y <= 10.
    const frame: Matrix = [1, -1, 1, 1, 0, 0]
    const clipped = clipLoopToBand(loopOf('M0 0H10V10H0Z'), frame, 0, 10)
    expect(areaOf(clipped)).toBeCloseTo(50, 6)
  })

  it('returns nothing when the band misses the shape', () => {
    expect(clipLoopToBand(loopOf('M0 0H10V10H0Z'), IDENTITY_FRAME, 20, 30)).toEqual([])
  })
})

function subpathsOf(d: string) {
  return parsePath(d).subpaths
}

describe('convexPolygonOf', () => {
  it('reads a rectangle in either direction', () => {
    expect(convexPolygonOf(subpathsOf('M0 0H10V5H0Z'))).toHaveLength(4)
    expect(convexPolygonOf(subpathsOf('M0 0V5H10V0Z'))).toHaveLength(4)
  })

  it('drops corners on a straight edge', () => {
    expect(convexPolygonOf(subpathsOf('M0 0H5H10V5H0Z'))).toHaveLength(4)
  })

  it('refuses dents, stars, curves and several subpaths', () => {
    expect(convexPolygonOf(subpathsOf('M0 0H10V10H5V5H0Z'))).toBeNull()
    expect(convexPolygonOf(subpathsOf('M50 0L79 90L2 35H98L21 90Z'))).toBeNull()
    expect(convexPolygonOf(subpathsOf(CIRCLE))).toBeNull()
    expect(convexPolygonOf(subpathsOf('M0 0H1V1H0ZM5 5H6V6H5Z'))).toBeNull()
  })
})

describe('clipLoopToConvexPolygon', () => {
  it('cuts a circle to a square inside it, keeping no curves', () => {
    const square = convexPolygonOf(subpathsOf('M-5 -5H5V5H-5Z'))!
    const clipped = clipLoopToConvexPolygon(loopOf(CIRCLE), square)
    expect(areaOf(clipped)).toBeCloseTo(100, 6)
  })

  it('cuts a circle to a tilted triangle exactly on the curves', () => {
    const triangle = convexPolygonOf(subpathsOf('M0 0L20 -20L20 20Z'))!
    const clipped = clipLoopToConvexPolygon(loopOf(CIRCLE), triangle)
    expect(clipped.some((segment) => segment.c1)).toBe(true)
    // A quarter of the circle lies between the lines y = x and y = -x on the right.
    expect(areaOf(clipped)).toBeCloseTo((Math.PI * 100) / 4, 0)
  })

  it('gives nothing when the polygon misses the loop', () => {
    const far = convexPolygonOf(subpathsOf('M100 100H110V110H100Z'))!
    expect(clipLoopToConvexPolygon(loopOf(CIRCLE), far)).toEqual([])
  })
})
