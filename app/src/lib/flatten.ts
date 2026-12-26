/**
 * Subpaths -> polylines, for the stroke outliner. Curves are split until each
 * piece is within `tolerance` of a straight line (flatness test on the control
 * points), so straight parts stay one segment and tight curves get more points.
 */
import { near, type Pt, type Seg, type Subpath } from './geom'

export type Polyline = {
  points: Pt[]
  closed: boolean
}

const MAX_DEPTH = 16

function distanceToLine(point: Pt, lineStart: Pt, lineEnd: Pt) {
  const dx = lineEnd.x - lineStart.x
  const dy = lineEnd.y - lineStart.y
  const length = Math.hypot(dx, dy)
  if (length < 1e-12) return Math.hypot(point.x - lineStart.x, point.y - lineStart.y)
  const cross = (point.x - lineStart.x) * dy - (point.y - lineStart.y) * dx
  return Math.abs(cross) / length
}

function midpoint(a: Pt, b: Pt): Pt {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function flattenCubic(p0: Pt, c1: Pt, c2: Pt, p1: Pt, tolerance: number, out: Pt[], depth: number) {
  const flatEnough = Math.max(distanceToLine(c1, p0, p1), distanceToLine(c2, p0, p1)) <= tolerance
  if (flatEnough || depth >= MAX_DEPTH) {
    out.push(p1)
    return
  }
  // de Casteljau split at t = 0.5
  const a = midpoint(p0, c1)
  const b = midpoint(c1, c2)
  const c = midpoint(c2, p1)
  const ab = midpoint(a, b)
  const bc = midpoint(b, c)
  const middle = midpoint(ab, bc)
  flattenCubic(p0, a, ab, middle, tolerance, out, depth + 1)
  flattenCubic(middle, bc, c, p1, tolerance, out, depth + 1)
}

function appendSegment(segment: Seg, tolerance: number, out: Pt[]) {
  if (segment.c1 && segment.c2) {
    flattenCubic(segment.p0, segment.c1, segment.c2, segment.p1, tolerance, out, 0)
    return
  }
  out.push(segment.p1)
}

function dropRepeats(points: Pt[]): Pt[] {
  const kept: Pt[] = []
  for (const point of points) {
    const previous = kept[kept.length - 1]
    if (previous && near(previous, point, 1e-9)) continue
    kept.push(point)
  }
  return kept
}

export function flattenSubpath(subpath: Subpath, tolerance: number): Polyline | null {
  if (!subpath.segs.length) return null
  const points: Pt[] = [subpath.segs[0].p0]
  for (const segment of subpath.segs) appendSegment(segment, tolerance, points)

  let cleaned = dropRepeats(points)
  const endsAtStart = cleaned.length > 1 && near(cleaned[0], cleaned[cleaned.length - 1], 1e-9)
  if (subpath.closed && endsAtStart) cleaned = cleaned.slice(0, -1)
  return { points: cleaned, closed: subpath.closed }
}

export function flattenSubpaths(subpaths: Subpath[], tolerance: number): Polyline[] {
  const polylines: Polyline[] = []
  for (const subpath of subpaths) {
    const polyline = flattenSubpath(subpath, tolerance)
    if (polyline) polylines.push(polyline)
  }
  return polylines
}
