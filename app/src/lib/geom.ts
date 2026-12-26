export interface Pt {
  x: number
  y: number
}

/** A straight line (no controls) or a cubic Bézier (c1 + c2). Absolute coordinates. */
export interface Seg {
  p0: Pt
  p1: Pt
  c1?: Pt
  c2?: Pt
}

/** One subpath: a run of connected segments starting at segs[0].p0. */
export interface Subpath {
  segs: Seg[]
  /** True when the source closed it with Z/z (segs then end back at the start point). */
  closed: boolean
}

/** 2D affine matrix [a b c d e f]:  x' = a·x + c·y + e,  y' = b·x + d·y + f */
export type Matrix = [number, number, number, number, number, number]

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0]

export const pt = (x: number, y: number): Pt => ({ x, y })
export const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y })
export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y })
export const scale = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k })

const EPS = 1e-9
export const near = (a: Pt, b: Pt, eps = EPS): boolean =>
  Math.abs(a.x - b.x) <= eps && Math.abs(a.y - b.y) <= eps

/** m1 · m2 (apply m2 first, then m1). */
export function multiply(m1: Matrix, m2: Matrix): Matrix {
  const [a1, b1, c1, d1, e1, f1] = m1
  const [a2, b2, c2, d2, e2, f2] = m2
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ]
}

export function apply(m: Matrix, p: Pt): Pt {
  return { x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] }
}

/** The matrix that undoes `m`, or null when `m` flattens the plane. */
export function invert(m: Matrix): Matrix | null {
  const [a, b, c, d, e, f] = m
  const determinant = a * d - b * c
  if (Math.abs(determinant) < 1e-12) return null
  const ia = d / determinant
  const ib = -b / determinant
  const ic = -c / determinant
  const id = a / determinant
  return [ia, ib, ic, id, -(ia * e + ic * f), -(ib * e + id * f)]
}

export function isIdentity(m: Matrix): boolean {
  return m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1 && m[4] === 0 && m[5] === 0
}

/** Béziers are affine-invariant, so transforming anchors and controls is exact. */
export function transformSubpaths(subpaths: Subpath[], m: Matrix): Subpath[] {
  if (isIdentity(m)) return subpaths
  return subpaths.map((sp) => ({
    closed: sp.closed,
    segs: sp.segs.map((s) => ({
      p0: apply(m, s.p0),
      p1: apply(m, s.p1),
      ...(s.c1 && s.c2 ? { c1: apply(m, s.c1), c2: apply(m, s.c2) } : {}),
    })),
  }))
}

export const isCubic = (s: Seg): s is Required<Seg> => !!(s.c1 && s.c2)

/** Quadratic → cubic (exact): C1 = P0 + 2/3(Q − P0), C2 = P2 + 2/3(Q − P2). */
export function quadToCubic(p0: Pt, q: Pt, p2: Pt): Seg {
  return {
    p0,
    p1: p2,
    c1: { x: p0.x + (2 / 3) * (q.x - p0.x), y: p0.y + (2 / 3) * (q.y - p0.y) },
    c2: { x: p2.x + (2 / 3) * (q.x - p2.x), y: p2.y + (2 / 3) * (q.y - p2.y) },
  }
}

/**
 * SVG elliptical arc → cubic Béziers (≤ 90° each), following the endpoint →
 * center parameterisation in SVG 1.1 implementation notes F.6.5 / F.6.6.
 */
export function arcToCubics(
  p0: Pt,
  rxIn: number,
  ryIn: number,
  phiDeg: number,
  largeArc: boolean,
  sweep: boolean,
  p1: Pt,
): Seg[] {
  if (near(p0, p1)) return []
  let rx = Math.abs(rxIn)
  let ry = Math.abs(ryIn)
  if (rx < EPS || ry < EPS) return [{ p0, p1 }]

  const phi = (((phiDeg % 360) + 360) % 360) * (Math.PI / 180)
  const cos = Math.cos(phi)
  const sin = Math.sin(phi)

  const dx2 = (p0.x - p1.x) / 2
  const dy2 = (p0.y - p1.y) / 2
  const x1p = cos * dx2 + sin * dy2
  const y1p = -sin * dx2 + cos * dy2

  // Scale radii up if they can't span the endpoints (F.6.6).
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
  if (lambda > 1) {
    const s = Math.sqrt(lambda)
    rx *= s
    ry *= s
  }

  const rx2 = rx * rx
  const ry2 = ry * ry
  const num = rx2 * ry2 - rx2 * y1p * y1p - ry2 * x1p * x1p
  const den = rx2 * y1p * y1p + ry2 * x1p * x1p
  const coef = (largeArc === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den))
  const cxp = (coef * rx * y1p) / ry
  const cyp = (coef * -ry * x1p) / rx
  const cx = cos * cxp - sin * cyp + (p0.x + p1.x) / 2
  const cy = sin * cxp + cos * cyp + (p0.y + p1.y) / 2

  const angle = (ux: number, uy: number, vx: number, vy: number) =>
    Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
  const theta1 = angle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
  let dTheta = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
  if (!sweep && dTheta > 0) dTheta -= 2 * Math.PI
  else if (sweep && dTheta < 0) dTheta += 2 * Math.PI

  const n = Math.max(1, Math.ceil(Math.abs(dTheta) / (Math.PI / 2) - 1e-9))
  const delta = dTheta / n
  const k = (4 / 3) * Math.tan(delta / 4)

  const map = (ux: number, uy: number): Pt => ({
    x: cx + cos * ux * rx - sin * uy * ry,
    y: cy + sin * ux * rx + cos * uy * ry,
  })

  const segs: Seg[] = []
  let start = p0
  for (let i = 0; i < n; i++) {
    const t1 = theta1 + i * delta
    const t2 = t1 + delta
    const cos1 = Math.cos(t1)
    const sin1 = Math.sin(t1)
    const cos2 = Math.cos(t2)
    const sin2 = Math.sin(t2)
    const end = i === n - 1 ? p1 : map(cos2, sin2)
    segs.push({
      p0: start,
      c1: map(cos1 - k * sin1, sin1 + k * cos1),
      c2: map(cos2 + k * sin2, sin2 - k * cos2),
      p1: end,
    })
    start = end
  }
  return segs
}
