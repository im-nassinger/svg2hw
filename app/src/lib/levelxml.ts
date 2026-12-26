/**
 * ArtSource[] → Happy Wheels LevelXML (art shapes, t="4").
 *
 * Format facts used here (see docs/art-and-polygons.md):
 *  - vertex v# = "x_y" or "x_y_inX_inY_outX_outY"
 *  - x,y are offsets from the shape center (p0,p1)
 *  - handles are offsets from their own vertex
 *  - the loop always closes last → first; n must equal the number of v#
 */
import { joinFittedPolygons } from './bridgeHoles'
import type { Rgba } from './color'
import { fillShapes } from './fillShapes'
import { near, sub, type Pt, type Seg, type Subpath } from './geom'
import type { Gradient } from './gradient'
import { paintedShapes } from './gradientFill'
import { cyclicVertices, isZero, ZERO, type HwVertex } from './hwVertex'
import { ShapeMerger } from './ShapeMerger'
import { effectiveStrokeWidth, outlineStroke } from './strokeOutline'
import type { ArtSource } from './svgExtract'

export type Placement = 'centered' | 'shared'
/** A stroke outline is never off by more than this fraction of the stroke's width (a round cap then gets two curves, since one curve is always about 1.8% of the radius off). */
const STROKE_WIDTH_TOLERANCE = 0.005
/**
 * ignore: drop strokes.
 * thin: the game's own 1px outline (p9); stroke-only paths become open lines (f="f").
 * shape: outline the stroke at its real width as filled art (caps, joins, dashes).
 */
export type StrokeMode = 'ignore' | 'thin' | 'shape'
/**
 * bands: a gradient fill becomes several shapes in steps of its colors.
 * average: one shape in the average color of the gradient's stops.
 */
export type GradientMode = 'bands' | 'average'

export interface BuildOptions {
  /** 1 = each shape centered on its own bbox; 2 = all shapes share one frame (original converter). */
  placement: Placement
  scale: number
  /** Stage position of the drawing's top-left corner. */
  x: number
  y: number
  /** First art id = idOffset + 1. */
  idOffset: number
  /** Wrap everything in one <g> group (like the original). */
  group: boolean
  strokes: StrokeMode
  /** Max distance between a stroke outline and the true curve, in output px. */
  strokeTolerance: number
  gradients: GradientMode
  /** Largest color change inside one gradient band, 0..255 on any channel. */
  gradientStep: number
  /** Join same-color fills into one shape where that draws the same picture. */
  mergeColors: boolean
  decimals: number
}

export const DEFAULT_OPTIONS: BuildOptions = {
  placement: 'centered',
  scale: 1,
  x: 400,
  y: 5200,
  idOffset: 0,
  group: true,
  strokes: 'shape',
  strokeTolerance: 0.25,
  gradients: 'bands',
  gradientStep: 12,
  mergeColors: true,
  decimals: 2,
}

export type { HwVertex }

export interface HwShape {
  vertices: HwVertex[]
  fill: number // -1 = none
  outline: number // -1 = none
  opacity: number // 0..100
  /** f="t": filled and closed. f="f": an open line, drawn with the outline only. */
  closed: boolean
}

export interface BuildResult {
  xml: string
  shapes: number
  vertices: number
  maxVertices: number
  bounds: { width: number; height: number }
  /** SVG user units -> stage coordinates: stage = user * scale + (x, y). */
  stageTransform: { scale: number; x: number; y: number }
  warnings: string[]
}

const NEAR = 1e-6

/** Drops zero-length straight segments (e.g. a Z right after returning to the start). */
function cleanSegs(segs: Seg[]): Seg[] {
  return segs.filter((s) => !(near(s.p0, s.p1, NEAR) && (!s.c1 || (near(s.c1, s.p0, NEAR) && near(s.c2!, s.p0, NEAR)))))
}

interface Loop {
  verts: HwVertex[]
  /** Incoming handle for verts[0], i.e. the curve from the last vertex back to the start. */
  closingIn: Pt
  start: Pt
}

/**
 * One subpath → vertex loop. Each segment contributes its start vertex: the
 * outgoing handle comes from this segment's c1, the incoming one from the
 * previous segment's c2. An open subpath also gets its end vertex; the game
 * then closes it with a straight line (same as an SVG fill does).
 */
function subpathLoop(sp: Subpath): Loop | null {
  const segs = cleanSegs(sp.segs)
  if (!segs.length) return null
  const start = segs[0].p0
  const verts: HwVertex[] = segs.map((s, i) => {
    const prev = i > 0 ? segs[i - 1] : null
    return {
      p: s.p0,
      hin: prev?.c2 ? sub(prev.c2, s.p0) : ZERO,
      hout: s.c1 ? sub(s.c1, s.p0) : ZERO,
    }
  })
  const last = segs[segs.length - 1]
  let closingIn = ZERO
  if (near(last.p1, start, NEAR)) {
    closingIn = last.c2 ? sub(last.c2, start) : ZERO
  } else {
    // Open: keep the end point; the auto-close back to the start is straight.
    verts.push({ p: last.p1, hin: last.c2 ? sub(last.c2, last.p1) : ZERO, hout: ZERO })
  }
  return { verts, closingIn, start }
}

/** Merges consecutive coincident vertices when the zero-length piece between them is straight. */
function mergeDuplicates(vs: HwVertex[]): HwVertex[] {
  const out: HwVertex[] = []
  for (const v of vs) {
    const prev = out[out.length - 1]
    if (prev && near(prev.p, v.p, NEAR) && isZero(prev.hout) && isZero(v.hin)) {
      out[out.length - 1] = { p: prev.p, hin: prev.hin, hout: v.hout }
    } else out.push(v)
  }
  return out
}

function colorOf(c: Rgba | null): number {
  return c ? c.rgb : -1
}

/**
 * One subpath as an open line (f="f"). The game draws no closing edge for open
 * art, so a closed subpath gets its start vertex again at the end.
 */
export function buildOpenLine(subpath: Subpath): HwVertex[] {
  const loop = subpathLoop(subpath)
  if (!loop) return []
  const segs = cleanSegs(subpath.segs)
  const lastSegment = segs[segs.length - 1]
  const returnsToStart = near(lastSegment.p1, loop.start, NEAR)
  if (!returnsToStart) return loop.verts
  const closingVertex = { p: loop.start, hin: loop.closingIn, hout: ZERO }
  return mergeDuplicates([...loop.verts, closingVertex])
}

function hasEnoughVertices(vertices: HwVertex[], closed: boolean) {
  const hasCurve = vertices.some((v) => !isZero(v.hin) || !isZero(v.hout))
  if (!closed) return vertices.length >= 2
  if (hasCurve) return vertices.length >= 2
  return vertices.length >= 3
}

function toOpacity(opacity: number, paintAlpha: number) {
  const combined = Math.max(0, Math.min(1, opacity * paintAlpha))
  return Math.round(combined * 100)
}

export interface ShapeOptions {
  strokes: StrokeMode
  scale: number
  strokeTolerance: number
  gradients: GradientMode
  gradientStep: number
}

export function toHwShapes(items: ArtSource[], options: ShapeOptions): { shapes: HwShape[]; warnings: string[] } {
  const shapes: HwShape[] = []
  let strokesSkipped = 0
  let thinWidthLost = 0
  let fillsFlattened = 0
  let gradientsAveraged = 0
  const tolerance = options.strokeTolerance > 0 ? options.strokeTolerance : 0.25

  const push = (shape: HwShape) => {
    if (hasEnoughVertices(shape.vertices, shape.closed)) shapes.push(shape)
  }

  for (const it of items) {
    const stroke = it.stroke
    const thinOutline = options.strokes === 'thin' && stroke ? colorOf(stroke.paint) : -1

    const banded = options.gradients === 'bands' && it.fillGradient !== null
    const painted = it.fill !== null && (banded || it.clip !== null)
    if (it.fill && it.fillGradient && !banded) gradientsAveraged++

    if (it.fill && painted) {
      let paint: Rgba | Gradient = it.fill
      if (banded && it.fillGradient) paint = it.fillGradient
      const pieces = paintedShapes({
        subpaths: it.subpaths,
        fillRule: it.fillRule,
        clip: it.clip,
        paint,
        opacity: it.opacity,
        step: options.gradientStep,
        tolerance: tolerance / options.scale,
        scale: options.scale,
      })
      // A 1px outline on every piece would draw the cuts too, so the outline is its own line below.
      for (const piece of pieces) {
        push({ vertices: piece.vertices, fill: piece.color.rgb, outline: -1, opacity: toOpacity(1, piece.color.alpha), closed: true })
      }
    } else if (it.fill) {
      const fill = fillShapes(it.subpaths, it.fillRule, tolerance / options.scale)
      if (fill.flattened) fillsFlattened++
      for (const vertices of fill.loops) {
        push({
          vertices,
          fill: colorOf(it.fill),
          outline: thinOutline,
          opacity: toOpacity(it.opacity, it.fill.alpha),
          closed: true,
        })
      }
    }
    if (!stroke) continue

    if (options.strokes === 'ignore') {
      strokesSkipped++
      continue
    }

    const strokeOpacity = toOpacity(it.opacity, stroke.paint.alpha)
    if (options.strokes === 'thin') {
      if (effectiveStrokeWidth(stroke) * options.scale > 1.5) thinWidthLost++
      if (it.fill && !painted) continue
      for (const subpath of it.subpaths) {
        push({ vertices: buildOpenLine(subpath), fill: -1, outline: thinOutline, opacity: strokeOpacity, closed: false })
      }
      continue
    }

    // One shape per stroke: its pieces never overlap, so even-odd fills them right.
    // Thin strokes need a finer fit than the precision setting, or their
    // caps and joins visibly change shape when zoomed in.
    const widthOnStage = effectiveStrokeWidth(stroke) * options.scale
    const strokeTolerance = Math.min(tolerance, widthOnStage * STROKE_WIDTH_TOLERANCE)
    const polygons = outlineStroke(stroke, strokeTolerance, options.scale)
    if (!polygons.length) continue
    push({
      vertices: cyclicVertices(joinFittedPolygons(polygons, strokeTolerance / options.scale)),
      fill: colorOf(stroke.paint),
      outline: -1,
      opacity: strokeOpacity,
      closed: true,
    })
  }

  const warnings: string[] = []
  if (fillsFlattened) {
    warnings.push(`${fillsFlattened} path(s) cross themselves, so their outline was redrawn to fill right in game`)
  }
  if (gradientsAveraged) warnings.push(`${gradientsAveraged} gradient(s) were drawn in their average color`)
  if (strokesSkipped) warnings.push(`${strokesSkipped} stroke(s) ignored`)
  if (thinWidthLost) warnings.push('Thin outlines are always 1px wide. Choose "Full width" to keep the stroke width')
  return { shapes, warnings }
}

function fmt(v: number, decimals: number): string {
  const k = 10 ** decimals
  let r = Math.round(v * k) / k
  if (Object.is(r, -0) || Math.abs(r) < 0.5 / k) r = 0
  return String(r)
}

function vertexString(v: HwVertex, d: number): string {
  const base = `${fmt(v.p.x, d)}_${fmt(v.p.y, d)}`
  const hin = { x: Number(fmt(v.hin.x, d)), y: Number(fmt(v.hin.y, d)) }
  const hout = { x: Number(fmt(v.hout.x, d)), y: Number(fmt(v.hout.y, d)) }
  if (isZero(hin) && isZero(hout)) return base
  return `${base}_${hin.x}_${hin.y}_${hout.x}_${hout.y}`
}

function bboxOf(vs: HwVertex[]) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const { p } of vs) {
    if (p.x < minX) minX = p.x
    if (p.y < minY) minY = p.y
    if (p.x > maxX) maxX = p.x
    if (p.y > maxY) maxY = p.y
  }
  return { minX, minY, maxX, maxY }
}

export function buildLevelXml(items: ArtSource[], opts: BuildOptions): BuildResult {
  const d = opts.decimals
  const s = opts.scale > 0 && Number.isFinite(opts.scale) ? opts.scale : 1
  const converted = toHwShapes(items, {
    strokes: opts.strokes,
    scale: s,
    strokeTolerance: opts.strokeTolerance,
    gradients: opts.gradients,
    gradientStep: opts.gradientStep,
  })
  const warnings = converted.warnings
  let shapes = converted.shapes
  if (opts.mergeColors) {
    const merger = new ShapeMerger(1 / s)
    shapes = merger.merge(shapes)
  }

  // Scale, then move the drawing so its top-left (by anchor points) is at (x, y).
  const scaled = shapes.map((sh) => ({
    ...sh,
    vertices: sh.vertices.map((v) => ({
      p: { x: v.p.x * s, y: v.p.y * s },
      hin: { x: v.hin.x * s, y: v.hin.y * s },
      hout: { x: v.hout.x * s, y: v.hout.y * s },
    })),
  }))
  const all = scaled.flatMap((sh) => sh.vertices)
  const bb = all.length ? bboxOf(all) : { minX: 0, minY: 0, maxX: 0, maxY: 0 }
  const W = bb.maxX - bb.minX
  const H = bb.maxY - bb.minY
  const toStage = (p: Pt): Pt => ({ x: opts.x + (p.x - bb.minX), y: opts.y + (p.y - bb.minY) })
  const frameCenter: Pt = { x: opts.x + W / 2, y: opts.y + H / 2 }

  const lines: string[] = []
  let totalVerts = 0
  let maxVerts = 0
  scaled.forEach((sh, i) => {
    let verts = sh.vertices.map((v) => ({ ...v, p: toStage(v.p) }))
    let center: Pt
    let w: number
    let h: number
    // Open lines stay centered: frame spikes would show as drawn lines.
    if (opts.placement === 'centered' || !sh.closed) {
      const b = bboxOf(verts)
      center = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 }
      w = b.maxX - b.minX
      h = b.maxY - b.minY
    } else {
      // Shared frame: pad every shape out to the full drawing bbox with
      // zero-area spikes so all shapes have identical extents (original trick).
      center = frameCenter
      w = W
      h = H
      const v0 = verts[0]
      verts = [
        { ...v0, hin: ZERO },
        ...verts.slice(1),
        { p: v0.p, hin: v0.hin, hout: ZERO },
        { p: { x: opts.x + W, y: opts.y + H }, hin: ZERO, hout: ZERO },
        { p: v0.p, hin: ZERO, hout: ZERO },
        { p: { x: opts.x, y: opts.y }, hin: ZERO, hout: ZERO },
      ]
    }
    const rel = verts.map((v) => ({ ...v, p: sub(v.p, center) }))
    totalVerts += rel.length
    maxVerts = Math.max(maxVerts, rel.length)
    const vAttrs = rel.map((v, k) => `v${k}="${vertexString(v, d)}"`).join(' ')
    lines.push(
      `<sh t="4" i="f" p0="${fmt(center.x, d)}" p1="${fmt(center.y, d)}" p2="${fmt(w, d)}" p3="${fmt(h, d)}" ` +
        `p4="0" p5="f" p6="f" p7="1" p8="${sh.fill}" p9="${sh.outline}" p10="${sh.opacity}" p11="1">` +
        `<v f="${sh.closed ? 't' : 'f'}" id="${opts.idOffset + i + 1}" n="${rel.length}" ${vAttrs}/></sh>`,
    )
  })

  const info = '<info v="1.87" x="300" y="5100" c="11" f="f" h="f" bg="0" bgc="16777215" e="1"/>'
  let body: string
  if (opts.group) {
    const gx = fmt(frameCenter.x, d)
    const gy = fmt(frameCenter.y, d)
    body =
      `<groups>\n<g x="${gx}" y="${gy}" r="0" ox="${fmt(-frameCenter.x, d)}" oy="${fmt(-frameCenter.y, d)}" ` +
      `s="f" f="f" o="100" im="f" fr="f">\n${lines.join('\n')}\n</g>\n</groups>`
  } else {
    body = `<shapes>\n${lines.join('\n')}\n</shapes>`
  }
  const xml = `<levelXML>\n${info}\n${body}\n</levelXML>`

  if (shapes.length > 10000) warnings.push(`${shapes.length} art shapes is over the editor's art limit of 10,000`)
  if (W > 20000 || H > 10000) warnings.push('The drawing is bigger than the 20000 by 10000 stage. Make Width and Height smaller')
  const stageTransform = { scale: s, x: opts.x - bb.minX, y: opts.y - bb.minY }
  return {
    xml,
    shapes: shapes.length,
    vertices: totalVerts,
    maxVertices: maxVerts,
    bounds: { width: W, height: H },
    stageTransform,
    warnings,
  }
}

/** Highest <v id="…"> in an existing level, to pick a safe ID offset (port of search_xml_id.py). */
export function highestArtId(levelXml: string): number {
  let max = 0
  for (const m of levelXml.matchAll(/<v\b[^>]*\bid="(-?\d+(?:\.\d+)?)"/g)) max = Math.max(max, Math.floor(Number(m[1])))
  return max
}
