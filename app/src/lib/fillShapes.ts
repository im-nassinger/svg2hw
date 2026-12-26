/**
 * A filled SVG path (any number of subpaths, nonzero or evenodd) -> one art
 * vertex loop the game fills the same way.
 *
 * The game fills an art loop with libtess using the even-odd rule
 * (gameTriangulation.ts), and subpaths are joined into the loop by zero-width
 * bridges, which even-odd ignores. So:
 *  - evenodd paths: every subpath goes in as it is.
 *  - nonzero paths: work out which subpaths are edges of a filled area and
 *    which change nothing (a same-direction ring inside a filled one), and
 *    leave the latter out; even-odd then gives the nonzero result. When
 *    subpaths cross each other or themselves no such choice exists, and the
 *    exact filled area is computed with Clipper instead and curves are fitted
 *    back onto it, finer for thin shapes.
 * Curves stay curves except in that last case.
 */
import { Clipper, ClipType, FillRule as ClipperFillRule, PolyTree64, type Paths64 } from '@countertype/clipper2-ts'
import { joinFittedPolygons, joinRings } from './bridgeHoles'
import { collectPolygons, toClipperPath, type PolygonWithHoles } from './clipperPolygons'
import { flattenSubpath } from './flatten'
import { FIT_OVERSAMPLE } from './strokeOutline'
import { IDENTITY, near, type Pt, type Seg, type Subpath } from './geom'
import { cyclicVertices, type HwVertex } from './hwVertex'
import type { FillRule } from './svgExtract'

export type FillResult = {
  /** Zero or one loop. */
  loops: HwVertex[][]
  /** True when the path had crossing subpaths and its outline was rebuilt from the exact filled area. */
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
}

const NEAR = 1e-6
const UNITS_PER_TOLERANCE = 16
/**
 * The fallback's curves may be off by at most this share of the shape's
 * thickness: a fixed tolerance visibly reshapes thin shapes (a 0.25 px error
 * on a 1 px leaf is a quarter of its width).
 */
const THICKNESS_TOLERANCE = 0.05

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
    parent: null, winding: 0, depth: 0, filled: false, role: 'redundant',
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
  }
}

function clipperFill(rings: Ring[], fillRule: FillRule, unitsPerUnit: number) {
  const paths: Paths64 = rings.map((ring) => toClipperPath(ring.points, unitsPerUnit))
  const rule = fillRule === 'evenodd' ? ClipperFillRule.EvenOdd : ClipperFillRule.NonZero
  return { paths, rule }
}

/**
 * The area the game would fill differently from the source: the kept rings filled even-odd (as
 * the game does) against all rings filled by the path's own rule. Comparing total areas instead
 * misses small folds, such as a font outline that doubles back over itself for a few pixels.
 */
function mismatchArea(rings: Ring[], kept: Ring[], fillRule: FillRule, unitsPerUnit: number) {
  const source = clipperFill(rings, fillRule, unitsPerUnit)
  const game = clipperFill(kept, 'evenodd', unitsPerUnit)
  const sourceArea = Clipper.union(source.paths, [], source.rule)
  const gameArea = Clipper.union(game.paths, [], game.rule)
  const difference = Clipper.xor(sourceArea, gameArea, ClipperFillRule.NonZero)
  return Math.abs(Clipper.areaPaths(difference)) / (unitsPerUnit * unitsPerUnit)
}

/** The exact filled area, flattened FIT_OVERSAMPLE times finer than `tolerance` so curves can be fitted back. */
function exactPolygons(rings: Ring[], fillRule: FillRule, tolerance: number): PolygonWithHoles[] {
  const fineTolerance = tolerance / FIT_OVERSAMPLE
  const unitsPerUnit = UNITS_PER_TOLERANCE / fineTolerance
  const fineRings = rings.map((ring) => {
    const polyline = flattenSubpath({ segs: ring.segs, closed: true }, fineTolerance)
    return { ...ring, points: polyline ? polyline.points : ring.points }
  })
  const { paths, rule } = clipperFill(fineRings, fillRule, unitsPerUnit)
  const tree = new PolyTree64()
  Clipper.booleanOpWithPolyTree(ClipType.Union, paths, null, tree, rule)
  const polygons: PolygonWithHoles[] = []
  collectPolygons(tree, unitsPerUnit, IDENTITY, polygons)
  return polygons
}

function perimeter(points: Pt[]) {
  let length = 0
  for (let i = 0; i < points.length; i++) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    length += Math.hypot(b.x - a.x, b.y - a.y)
  }
  return length
}

/** Twice the area over the perimeter: about the width of a long thin shape. */
function thicknessOf(polygons: PolygonWithHoles[]) {
  let area = 0
  let length = 0
  for (const polygon of polygons) {
    area += Math.abs(signedArea(polygon.outer))
    length += perimeter(polygon.outer)
    for (const hole of polygon.holes) {
      area -= Math.abs(signedArea(hole))
      length += perimeter(hole)
    }
  }
  if (!(length > 0)) return 0
  return (2 * area) / length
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

  if (fillRule === 'evenodd') {
    const joined = joinRings(rings.map((ring) => ring.segs))
    return { loops: [cyclicVertices(joined)], flattened: false }
  }

  classify(rings, fillRule)
  const unitsPerUnit = UNITS_PER_TOLERANCE / tolerance
  const kept = rings.filter((ring) => ring.role !== 'redundant')
  const mismatch = mismatchArea(rings, kept, fillRule, unitsPerUnit)
  const crosses = mismatch > tolerance * tolerance * rings.length

  if (crosses) {
    const polygons = exactPolygons(rings, fillRule, tolerance)
    if (!polygons.length) return { loops: [], flattened: true }
    const fitTolerance = Math.min(tolerance, thicknessOf(polygons) * THICKNESS_TOLERANCE)
    let fitted = polygons
    // Fitting needs points FIT_OVERSAMPLE times finer than its own tolerance.
    if (fitTolerance < tolerance) fitted = exactPolygons(rings, fillRule, fitTolerance)
    if (!fitted.length) return { loops: [], flattened: true }
    return { loops: [cyclicVertices(joinFittedPolygons(fitted, fitTolerance))], flattened: true }
  }

  const keptSegments = kept.map((ring) => ring.segs)
  return { loops: [cyclicVertices(joinRings(keptSegments))], flattened: false }
}
