/**
 * A filled SVG path (any number of subpaths, nonzero or evenodd) -> art vertex
 * loops the game fills correctly.
 *
 * The game fills an art loop with earcut (pixi.js 6). Earcut only cuts a hole
 * out when the hole runs the opposite way to the outer ring and is joined to
 * it by a zero-width bridge; a same-direction hole, or a bridge that crosses
 * other rings, makes earcut fill over the hole. So:
 *  1. Work out, with the SVG fill rule, which subpaths are outer edges of a
 *     filled area, which are holes, and which change nothing.
 *  2. Each outer ring becomes one loop, its holes reversed to run the other way
 *     and bridged in without crossing anything (bridgeHoles.ts). Curves stay curves.
 *  3. When subpaths cross each other or themselves, no such structure exists:
 *     the exact filled area is computed with Clipper instead (straight edges).
 */
import { Clipper, ClipType, FillRule as ClipperFillRule, PolyTree64, type Paths64 } from '@countertype/clipper2-ts'
import { bridgeHoles, bridgeRings } from './bridgeHoles'
import { collectPolygons, toClipperPath, type PolygonWithHoles } from './clipperPolygons'
import { flattenSubpath } from './flatten'
import { IDENTITY, near, sub, type Pt, type Seg, type Subpath } from './geom'
import { straightVertices, ZERO, type HwVertex } from './hwVertex'
import type { FillRule } from './svgExtract'

export type FillResult = {
  loops: HwVertex[][]
  /** True when the path had crossing subpaths and was outlined with straight edges. */
  flattened: boolean
}

type Ring = {
  segs: Seg[]
  points: Pt[]
  area: number
  minX: number
  minY: number
  maxX: number
  maxY: number
  parent: Ring | null
  winding: number
  depth: number
  filled: boolean
  role: 'outer' | 'hole' | 'redundant'
  holes: Ring[]
}

const NEAR = 1e-6
const UNITS_PER_TOLERANCE = 16
/** Relative area difference above which the rings are taken to cross. */
const AREA_MISMATCH = 0.002

function isDegenerate(segment: Seg) {
  const zeroLength = near(segment.p0, segment.p1, NEAR)
  if (!zeroLength) return false
  if (!segment.c1 || !segment.c2) return true
  return near(segment.c1, segment.p0, NEAR) && near(segment.c2, segment.p0, NEAR)
}

/** Segments of a subpath as a closed ring: fills close open subpaths with a straight line. */
function closedSegments(subpath: Subpath): Seg[] {
  const segs = subpath.segs.filter((segment) => !isDegenerate(segment))
  if (!segs.length) return segs
  const start = segs[0].p0
  const end = segs[segs.length - 1].p1
  if (!near(start, end, NEAR)) segs.push({ p0: end, p1: start })
  return segs
}

function signedArea(points: Pt[]) {
  let doubled = 0
  for (let i = 0; i < points.length; i++) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    doubled += a.x * b.y - b.x * a.y
  }
  return doubled / 2
}

function makeRing(subpath: Subpath, tolerance: number): Ring | null {
  const segs = closedSegments(subpath)
  if (!segs.length) return null
  const polyline = flattenSubpath({ segs, closed: true }, tolerance)
  if (!polyline || polyline.points.length < 3) return null
  const points = polyline.points
  // A self-crossing ring can have a signed area near 0 (a figure eight) and is
  // still kept: the exact-area check below then sends it to the fallback.
  const area = signedArea(points)

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const point of points) {
    minX = Math.min(minX, point.x)
    minY = Math.min(minY, point.y)
    maxX = Math.max(maxX, point.x)
    maxY = Math.max(maxY, point.y)
  }
  const tooThin = maxX - minX < tolerance || maxY - minY < tolerance
  if (tooThin) return null
  return {
    segs, points, area, minX, minY, maxX, maxY,
    parent: null, winding: 0, depth: 0, filled: false, role: 'redundant', holes: [],
  }
}

function containsPoint(ring: Ring, point: Pt) {
  if (point.x < ring.minX || point.x > ring.maxX || point.y < ring.minY || point.y > ring.maxY) return false
  let inside = false
  const points = ring.points
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i]
    const b = points[j]
    const crosses = a.y > point.y !== b.y > point.y
    if (!crosses) continue
    const crossingX = ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
    if (point.x < crossingX) inside = !inside
  }
  return inside
}

/** A point just inside the ring's edge (a vertex could sit on another ring's edge when rings touch). */
function samplePoint(ring: Ring): Pt {
  const a = ring.points[0]
  const b = ring.points[1]
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function classify(rings: Ring[], fillRule: FillRule) {
  const bySize = [...rings].sort((a, b) => Math.abs(b.area) - Math.abs(a.area))
  for (let index = 0; index < bySize.length; index++) {
    const ring = bySize[index]
    const sample = samplePoint(ring)
    // The smallest bigger ring that contains it is its parent.
    for (let candidate = index - 1; candidate >= 0; candidate--) {
      if (containsPoint(bySize[candidate], sample)) {
        ring.parent = bySize[candidate]
        break
      }
    }
    const parent = ring.parent
    ring.depth = parent ? parent.depth + 1 : 0
    ring.winding = (parent ? parent.winding : 0) + Math.sign(ring.area)
    if (fillRule === 'evenodd') ring.filled = ring.depth % 2 === 0
    else ring.filled = ring.winding !== 0

    const parentFilled = parent ? parent.filled : false
    if (ring.filled === parentFilled) ring.role = 'redundant'
    else if (ring.filled) ring.role = 'outer'
    else ring.role = 'hole'

    if (ring.role !== 'hole') continue
    let owner = parent
    while (owner && owner.role !== 'outer') owner = owner.parent
    owner?.holes.push(ring)
  }
}

function expectedArea(rings: Ring[]) {
  let total = 0
  for (const ring of rings) {
    if (ring.role === 'outer') total += Math.abs(ring.area)
    if (ring.role === 'hole') total -= Math.abs(ring.area)
  }
  return total
}

function clipperFill(rings: Ring[], fillRule: FillRule, unitsPerUnit: number) {
  const paths: Paths64 = rings.map((ring) => toClipperPath(ring.points, unitsPerUnit))
  const rule = fillRule === 'evenodd' ? ClipperFillRule.EvenOdd : ClipperFillRule.NonZero
  return { paths, rule }
}

function exactArea(rings: Ring[], fillRule: FillRule, unitsPerUnit: number) {
  const { paths, rule } = clipperFill(rings, fillRule, unitsPerUnit)
  const union = Clipper.union(paths, [], rule)
  return Math.abs(Clipper.areaPaths(union)) / (unitsPerUnit * unitsPerUnit)
}

function exactPolygons(rings: Ring[], fillRule: FillRule, unitsPerUnit: number): PolygonWithHoles[] {
  const { paths, rule } = clipperFill(rings, fillRule, unitsPerUnit)
  const tree = new PolyTree64()
  Clipper.booleanOpWithPolyTree(ClipType.Union, paths, null, tree, rule)
  const polygons: PolygonWithHoles[] = []
  collectPolygons(tree, unitsPerUnit, IDENTITY, polygons)
  return polygons
}

function reverseSegments(segs: Seg[]): Seg[] {
  return segs
    .slice()
    .reverse()
    .map((s) => (s.c1 && s.c2 ? { p0: s.p1, c1: s.c2, c2: s.c1, p1: s.p0 } : { p0: s.p1, p1: s.p0 }))
}

/** A closed ring as a cyclic vertex list: vertex k starts segment k. */
function cyclicVertices(segs: Seg[]): HwVertex[] {
  return segs.map((segment, index) => {
    const previous = segs[(index + segs.length - 1) % segs.length]
    return {
      p: segment.p0,
      hin: previous.c2 ? sub(previous.c2, segment.p0) : ZERO,
      hout: segment.c1 ? sub(segment.c1, segment.p0) : ZERO,
    }
  })
}

function outerLoop(outer: Ring): HwVertex[] {
  const outerPositive = outer.area > 0
  const holes = outer.holes.map((hole) => {
    const sameDirection = hole.area > 0 === outerPositive
    if (sameDirection) return reverseSegments(hole.segs)
    return hole.segs
  })
  return cyclicVertices(bridgeRings(outer.segs, holes))
}

/**
 * @param tolerance flattening tolerance in the same units as the subpaths;
 * used for the structure test and the fallback outline only.
 */
export function fillShapes(subpaths: Subpath[], fillRule: FillRule, tolerance: number): FillResult {
  const rings: Ring[] = []
  for (const subpath of subpaths) {
    const ring = makeRing(subpath, tolerance)
    if (ring) rings.push(ring)
  }
  if (!rings.length) return { loops: [], flattened: false }

  classify(rings, fillRule)
  const unitsPerUnit = UNITS_PER_TOLERANCE / tolerance
  const structured = expectedArea(rings)
  const exact = exactArea(rings, fillRule, unitsPerUnit)
  const mismatch = Math.abs(structured - exact)
  const crosses = mismatch > AREA_MISMATCH * Math.max(exact, structured) + tolerance * tolerance * rings.length

  if (crosses) {
    const polygons = exactPolygons(rings, fillRule, unitsPerUnit)
    const loops = polygons.map((polygon) => straightVertices(bridgeHoles(polygon)))
    return { loops, flattened: true }
  }

  const loops = rings.filter((ring) => ring.role === 'outer').map(outerLoop)
  return { loops, flattened: false }
}
