import { sub, type Pt, type Seg } from './geom'

/** One art vertex. Position is absolute until placement; handles are relative to the vertex. */
export type HwVertex = {
  p: Pt
  hin: Pt
  hout: Pt
}

export const ZERO: Pt = { x: 0, y: 0 }

export const isZero = (p: Pt) => Math.abs(p.x) < 1e-9 && Math.abs(p.y) < 1e-9

/** A closed ring as a cyclic vertex list: vertex k starts segment k. */
export function cyclicVertices(segs: Seg[]): HwVertex[] {
  return segs.map((segment, index) => {
    const previous = segs[(index + segs.length - 1) % segs.length]
    return {
      p: segment.p0,
      hin: previous.c2 ? sub(previous.c2, segment.p0) : ZERO,
      hout: segment.c1 ? sub(segment.c1, segment.p0) : ZERO,
    }
  })
}

export function straightVertices(points: Pt[]): HwVertex[] {
  return points.map((p) => ({ p, hin: ZERO, hout: ZERO }))
}

/** The inverse of cyclicVertices: vertex k and k + 1 bound segment k; zero handles on both ends make a line. */
export function segmentsOfLoop(vertices: HwVertex[]): Seg[] {
  return vertices.map((vertex, index) => {
    const next = vertices[(index + 1) % vertices.length]
    const straight = isZero(vertex.hout) && isZero(next.hin)
    if (straight) return { p0: vertex.p, p1: next.p }
    return {
      p0: vertex.p,
      p1: next.p,
      c1: { x: vertex.p.x + vertex.hout.x, y: vertex.p.y + vertex.hout.y },
      c2: { x: next.p.x + next.hin.x, y: next.p.y + next.hin.y },
    }
  })
}
