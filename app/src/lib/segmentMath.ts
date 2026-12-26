/** Exact operations on one segment (straight line or cubic Bezier): evaluate, split, solve. */
import type { Pt, Seg } from './geom'

type Axis = 'x' | 'y'

const BISECTION_STEPS = 60

export function pointAt(segment: Seg, t: number): Pt {
  if (!segment.c1 || !segment.c2) {
    return { x: segment.p0.x + (segment.p1.x - segment.p0.x) * t, y: segment.p0.y + (segment.p1.y - segment.p0.y) * t }
  }
  const u = 1 - t
  const a = u * u * u
  const b = 3 * u * u * t
  const c = 3 * u * t * t
  const d = t * t * t
  return {
    x: a * segment.p0.x + b * segment.c1.x + c * segment.c2.x + d * segment.p1.x,
    y: a * segment.p0.y + b * segment.c1.y + c * segment.c2.y + d * segment.p1.y,
  }
}

function lerp(a: Pt, b: Pt, t: number): Pt {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

/** de Casteljau split: the two halves trace exactly the same curve. */
export function splitAt(segment: Seg, t: number): [Seg, Seg] {
  if (!segment.c1 || !segment.c2) {
    const middle = lerp(segment.p0, segment.p1, t)
    return [{ p0: segment.p0, p1: middle }, { p0: middle, p1: segment.p1 }]
  }
  const a = lerp(segment.p0, segment.c1, t)
  const b = lerp(segment.c1, segment.c2, t)
  const c = lerp(segment.c2, segment.p1, t)
  const ab = lerp(a, b, t)
  const bc = lerp(b, c, t)
  const middle = lerp(ab, bc, t)
  return [
    { p0: segment.p0, c1: a, c2: ab, p1: middle },
    { p0: middle, c1: bc, c2: c, p1: segment.p1 },
  ]
}

function coordinates(segment: Seg, axis: Axis) {
  if (!segment.c1 || !segment.c2) return null
  return [segment.p0[axis], segment.c1[axis], segment.c2[axis], segment.p1[axis]]
}

/** Parameters in (0, 1) where the cubic's coordinate on `axis` has a turning point. */
export function turningPoints(segment: Seg, axis: Axis): number[] {
  const values = coordinates(segment, axis)
  if (!values) return []
  const [v0, v1, v2, v3] = values
  // Derivative / 3 = a t^2 + b t + c
  const a = -v0 + 3 * v1 - 3 * v2 + v3
  const b = 2 * (v0 - 2 * v1 + v2)
  const c = v1 - v0
  const roots: number[] = []
  if (Math.abs(a) < 1e-12) {
    if (Math.abs(b) > 1e-12) roots.push(-c / b)
  } else {
    const discriminant = b * b - 4 * a * c
    if (discriminant >= 0) {
      const root = Math.sqrt(discriminant)
      roots.push((-b + root) / (2 * a), (-b - root) / (2 * a))
    }
  }
  return roots.filter((t) => t > 0 && t < 1).sort((x, y) => x - y)
}

/** Parameters in [0, 1] where the segment's coordinate on `axis` equals `value`. */
export function solve(segment: Seg, axis: Axis, value: number): number[] {
  if (!segment.c1 || !segment.c2) {
    const start = segment.p0[axis]
    const delta = segment.p1[axis] - start
    if (delta === 0) return []
    const t = (value - start) / delta
    if (t < 0 || t > 1) return []
    return [t]
  }

  // Bisection on each monotonic piece.
  const bounds = [0, ...turningPoints(segment, axis), 1]
  const roots: number[] = []
  for (let piece = 0; piece < bounds.length - 1; piece++) {
    let low = bounds[piece]
    let high = bounds[piece + 1]
    const lowValue = pointAt(segment, low)[axis] - value
    const highValue = pointAt(segment, high)[axis] - value
    if (lowValue === 0) {
      roots.push(low)
      continue
    }
    if (lowValue * highValue > 0) continue
    const rising = highValue > lowValue
    for (let step = 0; step < BISECTION_STEPS; step++) {
      const middle = (low + high) / 2
      const middleValue = pointAt(segment, middle)[axis] - value
      if (middleValue < 0 === rising) low = middle
      else high = middle
    }
    roots.push((low + high) / 2)
  }
  const lastValue = pointAt(segment, 1)[axis] - value
  if (lastValue === 0) roots.push(1)
  return roots
}
