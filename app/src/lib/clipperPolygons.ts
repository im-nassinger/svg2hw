/** Conversions between our points and Clipper's integer paths, shared by the fill and stroke code. */
import type { Path64, PolyPath64 } from '@countertype/clipper2-ts'
import { apply, IDENTITY, type Matrix, type Pt } from './geom'

export type PolygonWithHoles = {
  outer: Pt[]
  holes: Pt[][]
}

export function toClipperPath(points: Pt[], unitsPerUnit: number): Path64 {
  return points.map((point) => ({ x: Math.round(point.x * unitsPerUnit), y: Math.round(point.y * unitsPerUnit) }))
}

export function fromClipperPath(path: Path64, unitsPerUnit: number, transform: Matrix = IDENTITY): Pt[] {
  return path.map((point) => {
    const local = { x: point.x / unitsPerUnit, y: point.y / unitsPerUnit }
    return apply(transform, local)
  })
}

/** Walks a Clipper PolyTree into outer rings with their holes (islands in holes become new outers). */
export function collectPolygons(node: PolyPath64, unitsPerUnit: number, transform: Matrix, out: PolygonWithHoles[]) {
  for (let outerIndex = 0; outerIndex < node.count; outerIndex++) {
    const outerNode = node.child(outerIndex)
    if (!outerNode.polygon) continue
    const holes: Pt[][] = []
    for (let holeIndex = 0; holeIndex < outerNode.count; holeIndex++) {
      const holeNode = outerNode.child(holeIndex)
      if (holeNode.polygon) holes.push(fromClipperPath(holeNode.polygon, unitsPerUnit, transform))
      collectPolygons(holeNode, unitsPerUnit, transform, out)
    }
    out.push({ outer: fromClipperPath(outerNode.polygon, unitsPerUnit, transform), holes })
  }
}
