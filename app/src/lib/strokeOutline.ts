/**
 * SVG stroke -> filled polygons. Happy Wheels art outlines are always 1px, so
 * a wide stroke has to become its own filled shape. The stroke is outlined in
 * the element's local space (flatten, dash, offset by width/2 with the SVG cap
 * and join) and the result is transformed to absolute coordinates.
 *
 * Clipper's offsetter unions everything it outputs, so overlapping pieces and
 * self-crossing paths come out as clean outer rings with holes.
 */
import { ClipperOffset, EndType, JoinType, PolyTree64 } from '@countertype/clipper2-ts'
import { collectPolygons, toClipperPath, type PolygonWithHoles } from './clipperPolygons'
import { applyDashes } from './dash'
import { flattenSubpaths } from './flatten'
import type { Matrix } from './geom'
import type { LineCap, LineJoin, StrokeStyle } from './svgExtract'

export type { PolygonWithHoles }

/** Integer units per tolerance step: Clipper works on integers. */
const UNITS_PER_TOLERANCE = 16
/**
 * The outline is computed this much finer than the tolerance, then curves are
 * fitted back onto it (fitCurves.ts) within the tolerance.
 */
export const FIT_OVERSAMPLE = 8

const END_TYPES: Record<LineCap, EndType> = {
  butt: EndType.Butt,
  round: EndType.Round,
  square: EndType.Square,
}

const JOIN_TYPES: Record<LineJoin, JoinType> = {
  miter: JoinType.Miter,
  round: JoinType.Round,
  bevel: JoinType.Bevel,
}

/** Largest stretch the matrix applies to any direction (its largest singular value). */
export function maxScaleOf(matrix: Matrix) {
  const [a, b, c, d] = matrix
  const sumOfSquares = a * a + b * b + c * c + d * d
  const determinant = a * d - b * c
  const discriminant = Math.sqrt(Math.max(0, sumOfSquares * sumOfSquares - 4 * determinant * determinant))
  return Math.sqrt((sumOfSquares + discriminant) / 2)
}

/** Stroke width after the element's transform, averaged over directions. */
export function effectiveStrokeWidth(stroke: StrokeStyle) {
  const [a, b, c, d] = stroke.transform
  const areaScale = Math.sqrt(Math.abs(a * d - b * c))
  return stroke.width * areaScale
}

/**
 * @param tolerance max deviation of the fitted outline, in output units; the
 * polygons returned are FIT_OVERSAMPLE times finer than that
 * @param outputScale the converter's scale option (output units per absolute unit)
 */
export function outlineStroke(stroke: StrokeStyle, tolerance: number, outputScale: number): PolygonWithHoles[] {
  const localScale = maxScaleOf(stroke.transform) * outputScale
  if (!(localScale > 0)) return []
  const localTolerance = tolerance / localScale / FIT_OVERSAMPLE
  const unitsPerLocal = UNITS_PER_TOLERANCE / localTolerance

  const polylines = flattenSubpaths(stroke.localSubpaths, localTolerance)
  const dashed = applyDashes(polylines, stroke.dashes, stroke.dashOffset)

  const offsetter = new ClipperOffset(stroke.miterLimit, UNITS_PER_TOLERANCE)
  const joinType = JOIN_TYPES[stroke.join]
  for (const polyline of dashed) {
    const path = toClipperPath(polyline.points, unitsPerLocal)
    if (polyline.closed && polyline.points.length > 2) {
      offsetter.addPath(path, joinType, EndType.Joined)
    } else {
      offsetter.addPath(path, joinType, END_TYPES[stroke.cap])
    }
  }

  const tree = new PolyTree64()
  const halfWidth = (stroke.width / 2) * unitsPerLocal
  offsetter.execute(halfWidth, tree)

  const polygons: PolygonWithHoles[] = []
  collectPolygons(tree, unitsPerLocal, stroke.transform, polygons)
  return polygons
}
