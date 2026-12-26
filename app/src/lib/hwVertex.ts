import type { Pt } from './geom'

/** One art vertex. Position is absolute until placement; handles are relative to the vertex. */
export type HwVertex = {
  p: Pt
  hin: Pt
  hout: Pt
}

export const ZERO: Pt = { x: 0, y: 0 }

export const isZero = (p: Pt) => Math.abs(p.x) < 1e-9 && Math.abs(p.y) < 1e-9

export function straightVertices(points: Pt[]): HwVertex[] {
  return points.map((p) => ({ p, hin: ZERO, hout: ZERO }))
}
