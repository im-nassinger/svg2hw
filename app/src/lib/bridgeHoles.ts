/**
 * Several closed rings -> one ring, since an art shape is a single loop.
 *
 * The game fills with the even-odd rule, so a zero-width bridge (out and back
 * along the same line) cancels out and any bridge would do. Bridges are still
 * kept short and clear of other edges, because with an outline (p9) they are
 * drawn: rings are taken left to right, and from each ring's leftmost point a
 * ray goes left; the bridge ends at the first edge it hits, so nothing lies
 * between its ends. Where an end falls inside a curve, the curve is split
 * there (exactly, so it looks the same).
 */
import { fitClosedRing } from './fitCurves'
import type { PolygonWithHoles } from './clipperPolygons'
import type { Pt, Seg } from './geom'
import { pointAt, solve, splitAt, turningPoints } from './segmentMath'

const EPSILON = 1e-9

type RayHit = {
  segmentIndex: number
  t: number
  point: Pt
}

/** Rotates a closed ring so it starts at its leftmost point (splitting a curve if needed). */
function startAtLeftmost(ring: Seg[]): Seg[] {
  let bestIndex = 0
  let bestT = 0
  let bestX = Infinity
  ring.forEach((segment, index) => {
    for (const t of [0, ...turningPoints(segment, 'x')]) {
      const x = pointAt(segment, t).x
      if (x < bestX - EPSILON) {
        bestX = x
        bestIndex = index
        bestT = t
      }
    }
  })
  if (bestT === 0) return [...ring.slice(bestIndex), ...ring.slice(0, bestIndex)]
  const [before, after] = splitAt(ring[bestIndex], bestT)
  return [after, ...ring.slice(bestIndex + 1), ...ring.slice(0, bestIndex), before]
}

/**
 * A segment lies inside the hull of its points, so this rules most segments
 * out cheaply. It runs for every segment on every ray, hence no arrays.
 */
function mayHit(segment: Seg, origin: Pt, bestX: number) {
  let minY = Math.min(segment.p0.y, segment.p1.y)
  let maxY = Math.max(segment.p0.y, segment.p1.y)
  let minX = Math.min(segment.p0.x, segment.p1.x)
  let maxX = Math.max(segment.p0.x, segment.p1.x)
  if (segment.c1 && segment.c2) {
    minY = Math.min(minY, segment.c1.y, segment.c2.y)
    maxY = Math.max(maxY, segment.c1.y, segment.c2.y)
    minX = Math.min(minX, segment.c1.x, segment.c2.x)
    maxX = Math.max(maxX, segment.c1.x, segment.c2.x)
  }
  if (minY > origin.y || maxY < origin.y) return false
  if (minX > origin.x + EPSILON) return false
  return maxX > bestX
}

/** The first edge of the ring hit by a ray going left from `origin`. */
function castLeft(ring: Seg[], origin: Pt): RayHit | null {
  let best: RayHit | null = null
  for (let segmentIndex = 0; segmentIndex < ring.length; segmentIndex++) {
    const bestX = best ? best.point.x : -Infinity
    if (!mayHit(ring[segmentIndex], origin, bestX)) continue
    for (const t of solve(ring[segmentIndex], 'y', origin.y)) {
      const point = pointAt(ring[segmentIndex], t)
      if (point.x > origin.x + EPSILON) continue
      if (best && point.x <= best.point.x) continue
      best = { segmentIndex, t, point: { x: point.x, y: origin.y } }
    }
  }
  return best
}

function squaredDistance(a: Pt, b: Pt) {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return dx * dx + dy * dy
}

/** Fallback when the ray finds nothing (a ring off to the side): bridge the nearest anchors. */
function nearestAnchorHit(ring: Seg[], origin: Pt): RayHit {
  let best: RayHit = { segmentIndex: 0, t: 0, point: ring[0].p0 }
  let bestDistance = Infinity
  for (let segmentIndex = 0; segmentIndex < ring.length; segmentIndex++) {
    const distance = squaredDistance(ring[segmentIndex].p0, origin)
    if (distance >= bestDistance) continue
    bestDistance = distance
    best = { segmentIndex, t: 0, point: ring[segmentIndex].p0 }
  }
  return best
}

function spliceHole(ring: Seg[], hole: Seg[]): Seg[] {
  const rotatedHole = startAtLeftmost(hole)
  const holeStart = rotatedHole[0].p0
  const hit = castLeft(ring, holeStart) ?? nearestAnchorHit(ring, holeStart)

  const target = ring[hit.segmentIndex]
  let before = ring.slice(0, hit.segmentIndex)
  let after = ring.slice(hit.segmentIndex)
  let bridgePoint = target.p0
  if (hit.t >= 1 - EPSILON) {
    before = ring.slice(0, hit.segmentIndex + 1)
    after = ring.slice(hit.segmentIndex + 1)
    bridgePoint = target.p1
  } else if (hit.t > EPSILON) {
    const [first, second] = splitAt(target, hit.t)
    before = [...ring.slice(0, hit.segmentIndex), first]
    after = [second, ...ring.slice(hit.segmentIndex + 1)]
    bridgePoint = first.p1
  }

  const bridgeIn: Seg = { p0: bridgePoint, p1: holeStart }
  const bridgeOut: Seg = { p0: holeStart, p1: bridgePoint }
  return [...before, bridgeIn, ...rotatedHole, bridgeOut, ...after]
}

function leftmostX(ring: Seg[]) {
  let minimum = Infinity
  for (const segment of ring) {
    for (const t of [0, ...turningPoints(segment, 'x')]) minimum = Math.min(minimum, pointAt(segment, t).x)
  }
  return minimum
}

/** Closed rings -> one closed ring of segments. */
export function joinRings(rings: Seg[][]): Seg[] {
  const ordered = rings.filter((ring) => ring.length > 0).map((ring) => ({ ring, left: leftmostX(ring) }))
  if (!ordered.length) return []
  ordered.sort((a, b) => a.left - b.left)
  let joined = ordered[0].ring
  for (let index = 1; index < ordered.length; index++) joined = spliceHole(joined, ordered[index].ring)
  return joined
}

function straightRing(points: Pt[]): Seg[] {
  return points.map((point, index) => ({ p0: point, p1: points[(index + 1) % points.length] }))
}

/** Straight-edged polygons with holes (from Clipper) -> the anchor points of one loop. */
export function joinPolygons(polygons: PolygonWithHoles[]): Pt[] {
  const rings: Seg[][] = []
  for (const polygon of polygons) {
    rings.push(straightRing(polygon.outer))
    for (const hole of polygon.holes) {
      if (hole.length > 2) rings.push(straightRing(hole))
    }
  }
  return joinRings(rings).map((segment) => segment.p0)
}

/** Finely flattened polygons with holes -> one loop of fitted curves, within `tolerance`. */
export function joinFittedPolygons(polygons: PolygonWithHoles[], tolerance: number): Seg[] {
  const rings: Seg[][] = []
  for (const polygon of polygons) {
    rings.push(fitClosedRing(polygon.outer, tolerance))
    for (const hole of polygon.holes) {
      if (hole.length > 2) rings.push(fitClosedRing(hole, tolerance))
    }
  }
  return joinRings(rings)
}
