/**
 * A filled path painted with a gradient (or clipped by a mask) -> flat-colored
 * art shapes, one per layer gradientBands.ts plans (stripes across a linear
 * gradient, rings of a radial one).
 *
 * Linear gradients: the shape's own curves are cut exactly along the band
 * lines (halfPlaneClip.ts). Radial gradients and masks: the filled area is
 * flattened finely, cut with Clipper, and curves are fitted back onto each
 * piece. Either way a piece only carries the part of the outline inside its
 * own band plus the cut lines, so a gradient costs about the shape's own
 * vertices plus a few per band.
 */
import { Clipper, ClipType, FillRule as ClipperFillRule, PolyTree64, PointInPolygonResult, type Paths64 } from '@countertype/clipper2-ts'
import { joinFittedPolygons } from './bridgeHoles'
import { collectPolygons, fromClipperPath, toClipperPath, type PolygonWithHoles } from './clipperPolygons'
import type { Rgba } from './color'
import { fillShapes } from './fillShapes'
import { flattenSubpath } from './flatten'
import { apply, IDENTITY, invert, type Matrix, type Pt, type Seg, type Subpath } from './geom'
import {
  colorAtParameter,
  isDegenerate,
  parameterInGradientSpace,
  type Gradient,
  type LinearGeometry,
  type RadialGeometry,
} from './gradient'
import { layersFromBands, planBands, type Layer } from './gradientBands'
import { clipLoopToBand, clipLoopToConvexPolygon, convexPolygonOf } from './halfPlaneClip'
import { cyclicVertices, segmentsOfLoop, type HwVertex } from './hwVertex'
import { pointAt, turningPoints } from './segmentMath'
import { FIT_OVERSAMPLE, maxScaleOf } from './strokeOutline'
import type { ClipShape, FillRule } from './svgExtract'

export type PaintedShape = {
  vertices: HwVertex[]
  /** Alpha is the shape's opacity, element opacity included. */
  color: Rgba
}

export type PaintRequest = {
  subpaths: Subpath[]
  fillRule: FillRule
  clip: ClipShape | null
  paint: Rgba | Gradient
  /** Element opacity, 0..1. */
  opacity: number
  /** Color step between bands, 0..255. */
  step: number
  /** Fit tolerance in absolute units. */
  tolerance: number
  /** Output units per absolute unit. */
  scale: number
}

const UNITS_PER_TOLERANCE = 16
/** Bands are never thinner than this on stage. */
const MIN_BAND_WIDTH = 0.1
const MAX_BANDS = 64
const MAX_BREAKPOINT_PERIODS = 200

type Area = {
  paths: Paths64
  unitsPerUnit: number
  tolerance: number
}

function toPaths(subpaths: Subpath[], fineTolerance: number, unitsPerUnit: number): Paths64 {
  const paths: Paths64 = []
  for (const subpath of subpaths) {
    const polyline = flattenSubpath(subpath, fineTolerance)
    if (!polyline || polyline.points.length < 3) continue
    paths.push(toClipperPath(polyline.points, unitsPerUnit))
  }
  return paths
}

function clipperRule(fillRule: FillRule) {
  if (fillRule === 'evenodd') return ClipperFillRule.EvenOdd
  return ClipperFillRule.NonZero
}

function filledArea(request: PaintRequest): Area {
  const fineTolerance = request.tolerance / FIT_OVERSAMPLE
  const unitsPerUnit = UNITS_PER_TOLERANCE / fineTolerance
  const shapePaths = toPaths(request.subpaths, fineTolerance, unitsPerUnit)
  let paths = Clipper.union(shapePaths, clipperRule(request.fillRule))
  if (request.clip) {
    const clipPaths = toPaths(request.clip.subpaths, fineTolerance, unitsPerUnit)
    const clipArea = Clipper.union(clipPaths, clipperRule(request.clip.fillRule))
    paths = Clipper.intersect(paths, clipArea, ClipperFillRule.NonZero)
  }
  return { paths, unitsPerUnit, tolerance: request.tolerance }
}

function areaPoints(area: Area): Pt[] {
  const points: Pt[] = []
  for (const path of area.paths) points.push(...fromClipperPath(path, area.unitsPerUnit))
  return points
}

function shapeFromTree(tree: PolyTree64, area: Area): HwVertex[] | null {
  const polygons: PolygonWithHoles[] = []
  collectPolygons(tree, area.unitsPerUnit, IDENTITY, polygons)
  if (!polygons.length) return null
  const segments = joinFittedPolygons(polygons, area.tolerance)
  if (!segments.length) return null
  return cyclicVertices(segments)
}

function wholeArea(area: Area) {
  const tree = new PolyTree64()
  Clipper.booleanOpWithPolyTree(ClipType.Union, area.paths, null, tree, ClipperFillRule.NonZero)
  return shapeFromTree(tree, area)
}

function intersectArea(area: Area, region: Paths64) {
  const tree = new PolyTree64()
  Clipper.booleanOpWithPolyTree(ClipType.Intersection, area.paths, region, tree, ClipperFillRule.NonZero)
  return shapeFromTree(tree, area)
}

/** Where the gradient sits relative to the shape, in gradient space. */
type Frame = {
  gradient: Gradient
  toAbsolute: Matrix
  /** Gradient-space points of the shape's outline. */
  points: Pt[]
  from: number
  to: number
}

function containsPoint(area: Area, point: Pt) {
  const scaled = { x: Math.round(point.x * area.unitsPerUnit), y: Math.round(point.y * area.unitsPerUnit) }
  let inside = false
  for (const path of area.paths) {
    const result = Clipper.pointInPolygon(scaled, path)
    if (result !== PointInPolygonResult.IsOutside) inside = !inside
  }
  return inside
}

function frameOf(gradient: Gradient, area: Area): Frame | null {
  const toGradient = invert(gradient.transform)
  if (!toGradient) return null
  const points = areaPoints(area).map((point) => apply(toGradient, point))
  if (!points.length) return null

  let from = Infinity
  let to = -Infinity
  for (const point of points) {
    const parameter = parameterInGradientSpace(gradient.geometry, point)
    from = Math.min(from, parameter)
    to = Math.max(to, parameter)
  }
  const geometry = gradient.geometry
  if (geometry.kind === 'radial') {
    const focal = apply(gradient.transform, geometry.focal)
    if (containsPoint(area, focal)) from = 0
  }
  return { gradient, toAbsolute: gradient.transform, points, from, to }
}

/** Absolute units between the parameter values t and t + 1. */
function absoluteUnitsPerParameter(frame: Frame) {
  const geometry = frame.gradient.geometry
  if (geometry.kind === 'linear') {
    const toParameter = parameterFrame(frame.gradient, geometry)
    if (!toParameter) return 1
    return 1 / Math.hypot(toParameter[0], toParameter[2])
  }
  const [a, b, c, d] = frame.toAbsolute
  return geometry.radius * Math.sqrt(Math.abs(a * d - b * c))
}

function breakpointsOf(gradient: Gradient, from: number, to: number) {
  const offsets = gradient.stops.map((stop) => stop.offset)
  if (gradient.spread === 'pad') return offsets

  const firstPeriod = Math.floor(from)
  const lastPeriod = Math.ceil(to)
  if (lastPeriod - firstPeriod > MAX_BREAKPOINT_PERIODS) return []
  const breakpoints: number[] = []
  for (let period = firstPeriod; period <= lastPeriod; period++) {
    for (const offset of offsets) {
      if (gradient.spread === 'repeat') {
        breakpoints.push(period + offset)
        continue
      }
      const isEven = period % 2 === 0
      if (isEven) breakpoints.push(period + offset)
      else breakpoints.push(period + 1 - offset)
    }
  }
  return breakpoints
}

function linearRegion(frame: Frame, geometry: LinearGeometry, layer: Layer, area: Area): Paths64 {
  const axis = { x: geometry.end.x - geometry.start.x, y: geometry.end.y - geometry.start.y }
  const axisLength = Math.hypot(axis.x, axis.y)
  const normal = { x: -axis.y / axisLength, y: axis.x / axisLength }

  let lowestSide = Infinity
  let highestSide = -Infinity
  for (const point of frame.points) {
    const side = (point.x - geometry.start.x) * normal.x + (point.y - geometry.start.y) * normal.y
    lowestSide = Math.min(lowestSide, side)
    highestSide = Math.max(highestSide, side)
  }
  const sideMargin = (highestSide - lowestSide) * 0.1 + axisLength
  const parameterMargin = frame.to - frame.from + 1

  let start = layer.start
  if (!Number.isFinite(start)) start = frame.from - parameterMargin
  let end = layer.end
  if (!Number.isFinite(end)) end = frame.to + parameterMargin

  const corner = (parameter: number, side: number) => {
    const local = {
      x: geometry.start.x + axis.x * parameter + normal.x * side,
      y: geometry.start.y + axis.y * parameter + normal.y * side,
    }
    return apply(frame.toAbsolute, local)
  }
  const low = lowestSide - sideMargin
  const high = highestSide + sideMargin
  const quad = [corner(start, low), corner(end, low), corner(end, high), corner(start, high)]
  return [toClipperPath(quad, area.unitsPerUnit)]
}

function circlePath(frame: Frame, geometry: RadialGeometry, parameter: number, area: Area) {
  const center = {
    x: geometry.focal.x + (geometry.center.x - geometry.focal.x) * parameter,
    y: geometry.focal.y + (geometry.center.y - geometry.focal.y) * parameter,
  }
  const radius = geometry.radius * parameter
  const absoluteRadius = radius * maxScaleOf(frame.toAbsolute)
  const fineTolerance = area.tolerance / FIT_OVERSAMPLE
  const ratio = Math.max(-1, Math.min(1, 1 - fineTolerance / absoluteRadius))
  const idealCount = Math.ceil(Math.PI / Math.acos(ratio))
  const count = Math.max(16, Math.min(2048, idealCount))
  const points: Pt[] = []
  for (let index = 0; index < count; index++) {
    const angle = (2 * Math.PI * index) / count
    const local = { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) }
    points.push(apply(frame.toAbsolute, local))
  }
  return toClipperPath(points, area.unitsPerUnit)
}

/** A rectangle well around the area, standing in for the whole plane. */
function boundsWithMargin(area: Area) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const path of area.paths) {
    for (const point of path) {
      minX = Math.min(minX, point.x)
      minY = Math.min(minY, point.y)
      maxX = Math.max(maxX, point.x)
      maxY = Math.max(maxY, point.y)
    }
  }
  const margin = Math.max(maxX - minX, maxY - minY) + 16
  return [
    { x: minX - margin, y: minY - margin },
    { x: maxX + margin, y: minY - margin },
    { x: maxX + margin, y: maxY + margin },
    { x: minX - margin, y: maxY + margin },
  ]
}

/** null: the whole plane. */
function radialRegion(frame: Frame, geometry: RadialGeometry, layer: Layer, area: Area): Paths64 | null {
  const hasOuter = Number.isFinite(layer.end)
  const hasInner = Number.isFinite(layer.start) && layer.start > 0
  if (!hasOuter && !hasInner) return null
  if (!hasOuter) {
    const everything = [boundsWithMargin(area)]
    const inner = circlePath(frame, geometry, layer.start, area)
    return Clipper.difference(everything, [inner], ClipperFillRule.NonZero)
  }
  const outer = circlePath(frame, geometry, layer.end, area)
  if (!hasInner) return [outer]
  const inner = circlePath(frame, geometry, layer.start, area)
  return Clipper.difference([outer], [inner], ClipperFillRule.NonZero)
}

function layerShape(frame: Frame, layer: Layer, area: Area) {
  const coversAll = !Number.isFinite(layer.start) && !Number.isFinite(layer.end)
  if (coversAll) return wholeArea(area)
  const geometry = frame.gradient.geometry
  let region: Paths64 | null
  if (geometry.kind === 'linear') region = linearRegion(frame, geometry, layer, area)
  else region = radialRegion(frame, geometry, layer, area)
  if (!region) return wholeArea(area)
  return intersectArea(area, region)
}

function solidShape(area: Area, color: Rgba, opacity: number): PaintedShape[] {
  const vertices = wholeArea(area)
  if (!vertices) return []
  return [{ vertices, color: { rgb: color.rgb, alpha: color.alpha * opacity } }]
}

function lastStopColor(gradient: Gradient) {
  return gradient.stops[gradient.stops.length - 1].color
}

function planLayers(gradient: Gradient, from: number, to: number, absolutePerParameter: number, request: PaintRequest) {
  const unitsPerParameter = absolutePerParameter * request.scale
  const bands = planBands({
    colorAt: (parameter) => colorAtParameter(gradient, parameter),
    from,
    to,
    breakpoints: breakpointsOf(gradient, from, to),
    step: request.step,
    minWidth: MIN_BAND_WIDTH / unitsPerParameter,
    maxBands: MAX_BANDS,
  })
  return layersFromBands(bands, request.opacity)
}

/** Absolute coordinates -> (gradient parameter, a perpendicular coordinate), for a linear gradient. */
function parameterFrame(gradient: Gradient, geometry: LinearGeometry): Matrix | null {
  const toGradient = invert(gradient.transform)
  if (!toGradient) return null
  const axisX = geometry.end.x - geometry.start.x
  const axisY = geometry.end.y - geometry.start.y
  const lengthSquared = axisX * axisX + axisY * axisY
  const alongX = (toGradient[0] * axisX + toGradient[1] * axisY) / lengthSquared
  const alongY = (toGradient[2] * axisX + toGradient[3] * axisY) / lengthSquared
  const offset = ((toGradient[4] - geometry.start.x) * axisX + (toGradient[5] - geometry.start.y) * axisY) / lengthSquared
  return [alongX, -alongY, alongY, alongX, offset, 0]
}

function parameterRange(loop: Seg[], frame: Matrix) {
  let from = Infinity
  let to = -Infinity
  for (const segment of loop) {
    const inFrame: Seg = { p0: apply(frame, segment.p0), p1: apply(frame, segment.p1) }
    if (segment.c1 && segment.c2) {
      inFrame.c1 = apply(frame, segment.c1)
      inFrame.c2 = apply(frame, segment.c2)
    }
    for (const t of [0, 1, ...turningPoints(inFrame, 'x')]) {
      const x = pointAt(inFrame, t).x
      from = Math.min(from, x)
      to = Math.max(to, x)
    }
  }
  return { from, to }
}

/** The filled outline as one loop of segments, cut to a convex clip if there is one. */
function outlineLoop(request: PaintRequest, clipPolygon: Pt[] | null) {
  const fill = fillShapes(request.subpaths, request.fillRule, request.tolerance)
  const whole = fill.loops[0]
  if (!whole) return null
  const loop = segmentsOfLoop(whole)
  if (!clipPolygon) return { loop, vertices: whole }
  const clipped = clipLoopToConvexPolygon(loop, clipPolygon)
  if (clipped.length < 2) return null
  return { loop: clipped, vertices: cyclicVertices(clipped) }
}

function linearShapes(request: PaintRequest, gradient: Gradient, geometry: LinearGeometry, clipPolygon: Pt[] | null): PaintedShape[] | null {
  const frame = parameterFrame(gradient, geometry)
  if (!frame) return null
  const outline = outlineLoop(request, clipPolygon)
  if (!outline) return []
  const { loop, vertices: whole } = outline
  const { from, to } = parameterRange(loop, frame)
  const steepness = Math.hypot(frame[0], frame[2])
  const layers = planLayers(gradient, from, to, 1 / steepness, request)

  const shapes: PaintedShape[] = []
  for (const layer of layers) {
    const coversAll = !Number.isFinite(layer.start) && !Number.isFinite(layer.end)
    if (coversAll) {
      shapes.push({ vertices: whole, color: layer.color })
      continue
    }
    const clipped = clipLoopToBand(loop, frame, layer.start, layer.end)
    if (clipped.length < 2) continue
    shapes.push({ vertices: cyclicVertices(clipped), color: layer.color })
  }
  return shapes
}

/** A solid fill cut exactly to a convex clip. */
function solidClippedShape(request: PaintRequest, color: Rgba, clipPolygon: Pt[]): PaintedShape[] {
  const outline = outlineLoop(request, clipPolygon)
  if (!outline) return []
  return [{ vertices: outline.vertices, color: { rgb: color.rgb, alpha: color.alpha * request.opacity } }]
}

/**
 * Shapes cut along straight lines only, exactly on the original curves, or
 * null when the request needs the flattened Clipper path.
 */
function exactShapes(request: PaintRequest): PaintedShape[] | null {
  const paint = request.paint
  let clipPolygon: Pt[] | null = null
  if (request.clip) {
    clipPolygon = convexPolygonOf(request.clip.subpaths)
    if (!clipPolygon) return null
  }

  const isGradient = 'stops' in paint
  if (!isGradient) {
    if (!clipPolygon) return null
    return solidClippedShape(request, paint, clipPolygon)
  }
  if (isDegenerate(paint)) {
    if (!clipPolygon) return null
    return solidClippedShape(request, lastStopColor(paint), clipPolygon)
  }
  if (paint.geometry.kind !== 'linear') return null
  return linearShapes(request, paint, paint.geometry, clipPolygon)
}

export function paintedShapes(request: PaintRequest): PaintedShape[] {
  const paint = request.paint
  const isGradient = 'stops' in paint
  const usable = isGradient && !isDegenerate(paint)
  const exact = exactShapes(request)
  if (exact) return exact

  const area = filledArea(request)
  if (!area.paths.length) return []
  if (!isGradient) return solidShape(area, paint, request.opacity)
  if (!usable) return solidShape(area, lastStopColor(paint), request.opacity)

  const frame = frameOf(paint, area)
  if (!frame) return solidShape(area, lastStopColor(paint), request.opacity)
  const layers = planLayers(paint, frame.from, frame.to, absoluteUnitsPerParameter(frame), request)

  const shapes: PaintedShape[] = []
  for (const layer of layers) {
    const vertices = layerShape(frame, layer, area)
    if (vertices) shapes.push({ vertices, color: layer.color })
  }
  return shapes
}
