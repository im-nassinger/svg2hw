import { describe, expect, it } from 'vitest'
import { joinPolygons } from './bridgeHoles'
import { applyDashes } from './dash'
import { IDENTITY, type Matrix, type Pt } from './geom'
import { parsePath } from './pathParser'
import { effectiveStrokeWidth, outlineStroke, type PolygonWithHoles } from './strokeOutline'
import type { StrokeStyle } from './svgExtract'

const strokeOf = (d: string, overrides: Partial<StrokeStyle> = {}): StrokeStyle => ({
  paint: { rgb: 0, alpha: 1 },
  width: 10,
  cap: 'butt',
  join: 'miter',
  miterLimit: 4,
  dashes: [],
  dashOffset: 0,
  localSubpaths: parsePath(d).subpaths,
  transform: IDENTITY,
  ...overrides,
})

function ringArea(points: Pt[]) {
  let doubled = 0
  for (let i = 0; i < points.length; i++) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    doubled += a.x * b.y - b.x * a.y
  }
  return doubled / 2
}

function polygonArea(polygon: PolygonWithHoles) {
  const outer = Math.abs(ringArea(polygon.outer))
  const holes = polygon.holes.reduce((sum, hole) => sum + Math.abs(ringArea(hole)), 0)
  return outer - holes
}

function bounds(points: Pt[]) {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
}

describe('outlineStroke', () => {
  it('butt cap: a line becomes a width x length box', () => {
    const [box] = outlineStroke(strokeOf('M0 0 L100 0'), 0.1, 1)
    expect(bounds(box.outer)).toEqual({ minX: 0, maxX: 100, minY: -5, maxY: 5 })
  })

  it('square cap extends both ends by half the width', () => {
    const [box] = outlineStroke(strokeOf('M0 0 L100 0', { cap: 'square' }), 0.1, 1)
    expect(bounds(box.outer)).toEqual({ minX: -5, maxX: 105, minY: -5, maxY: 5 })
  })

  it('round cap adds half circles', () => {
    const [shape] = outlineStroke(strokeOf('M0 0 L100 0', { cap: 'round' }), 0.01, 1)
    const expected = 100 * 10 + Math.PI * 5 * 5
    expect(polygonArea(shape)).toBeCloseTo(expected, 0)
  })

  it('a closed path gives a ring: one outer with one hole', () => {
    const polygons = outlineStroke(strokeOf('M0 0 H100 V100 H0 Z'), 0.1, 1)
    expect(polygons).toHaveLength(1)
    expect(polygons[0].holes).toHaveLength(1)
    expect(polygonArea(polygons[0])).toBeCloseTo(110 * 110 - 90 * 90, 0)
  })

  it('miter limit: a sharp corner past the limit is cut', () => {
    const sharp = 'M0 0 L100 10 L0 20'
    const [mitered] = outlineStroke(strokeOf(sharp, { miterLimit: 100 }), 0.1, 1)
    const [limited] = outlineStroke(strokeOf(sharp, { miterLimit: 1 }), 0.1, 1)
    expect(bounds(mitered.outer).maxX).toBeGreaterThan(bounds(limited.outer).maxX + 20)
  })

  it('outlines in local space, so a scaled element gets a scaled pen', () => {
    const stretched: Matrix = [3, 0, 0, 1, 0, 0]
    const [box] = outlineStroke(strokeOf('M0 0 L0 100', { transform: stretched }), 0.1, 1)
    // Vertical line, pen 10 wide, stretched 3x horizontally: 30 wide, 100 tall.
    expect(bounds(box.outer)).toEqual({ minX: -15, maxX: 15, minY: 0, maxY: 100 })
  })

  it('effective width uses the transform', () => {
    expect(effectiveStrokeWidth(strokeOf('M0 0 L1 0', { transform: [2, 0, 0, 2, 0, 0] }))).toBe(20)
  })

  it('dashed lines become one polygon per dash', () => {
    const polygons = outlineStroke(strokeOf('M0 0 L100 0', { dashes: [10, 10] }), 0.1, 1)
    expect(polygons).toHaveLength(5)
  })
})

describe('applyDashes', () => {
  const line = { points: [{ x: 0, y: 0 }, { x: 100, y: 0 }], closed: false }

  it('splits by the pattern', () => {
    const dashes = applyDashes([line], [30, 20], 0)
    expect(dashes.map((d) => [d.points[0].x, d.points[d.points.length - 1].x])).toEqual([[0, 30], [50, 80]])
  })

  it('honours the dash offset', () => {
    const dashes = applyDashes([line], [30, 20], 10)
    expect(dashes.map((d) => [d.points[0].x, d.points[d.points.length - 1].x])).toEqual([[0, 20], [40, 70], [90, 100]])
  })

  it('walks corners without breaking the dash', () => {
    const corner = { points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], closed: false }
    const [first] = applyDashes([corner], [15, 100], 0)
    expect(first.points).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 5 }])
  })
})

describe('joinPolygons', () => {
  it('cuts a hole in with a bridge going straight left from its leftmost point', () => {
    const outer = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]
    const hole = [{ x: 2, y: 2 }, { x: 2, y: 8 }, { x: 8, y: 8 }, { x: 8, y: 2 }]
    const loop = joinPolygons([{ outer, holes: [hole] }])
    expect(loop.map((p) => `${p.x},${p.y}`)).toEqual([
      '0,0', '10,0', '10,10', '0,10', '0,2', '2,2', '2,8', '8,8', '8,2', '2,2', '0,2',
    ])
    // A zero-width bridge keeps the signed area of outer minus hole.
    expect(Math.abs(ringArea(loop))).toBe(100 - 36)
  })

  it('a bridge stops at the first edge to its left, so it never crosses another ring', () => {
    const outer = [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 10 }, { x: 0, y: 10 }]
    const left = [{ x: 5, y: 2 }, { x: 5, y: 8 }, { x: 10, y: 8 }, { x: 10, y: 2 }]
    const right = [{ x: 20, y: 3 }, { x: 20, y: 7 }, { x: 25, y: 7 }, { x: 25, y: 3 }]
    const loop = joinPolygons([{ outer, holes: [right, left] }])
    expect(loop.map((p) => `${p.x},${p.y}`)).toContain('10,3')
    expect(Math.abs(ringArea(loop))).toBe(300 - 30 - 20)
  })

  it('separate polygons join into one loop', () => {
    const a = { outer: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }], holes: [] }
    const b = { outer: [{ x: 5, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 1 }], holes: [] }
    expect(joinPolygons([a, b]).length).toBe(3 + 3 + 2)
  })
})
