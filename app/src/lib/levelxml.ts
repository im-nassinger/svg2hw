/**
 * ArtSource[] → Happy Wheels LevelXML (art shapes, t="4").
 *
 * Format facts used here (see docs/art-and-polygons.md):
 *  - vertex v# = "x_y" or "x_y_inX_inY_outX_outY"
 *  - x,y are offsets from the shape center (p0,p1)
 *  - handles are offsets from their own vertex
 *  - the loop always closes last → first; n must equal the number of v#
 */
import type { Rgba } from './color'
import { near, sub, type Pt, type Seg, type Subpath } from './geom'
import type { ArtSource } from './svgExtract'

export type Placement = 'centered' | 'shared'
export type StrokeMode = 'ignore' | 'outline'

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
  decimals: number
}

export const DEFAULT_OPTIONS: BuildOptions = {
  placement: 'centered',
  scale: 1,
  x: 400,
  y: 5200,
  idOffset: 0,
  group: true,
  strokes: 'ignore',
  decimals: 2,
}

/** One art vertex. Position is absolute until placement; handles are relative to the vertex. */
export interface HwVertex {
  p: Pt
  hin: Pt
  hout: Pt
}

export interface HwShape {
  vertices: HwVertex[]
  fill: number // -1 = none
  outline: number // -1 = none
  opacity: number // 0..100
}

export interface BuildResult {
  xml: string
  shapes: number
  vertices: number
  maxVertices: number
  bounds: { width: number; height: number }
  warnings: string[]
}

const ZERO: Pt = { x: 0, y: 0 }
const isZero = (p: Pt) => Math.abs(p.x) < 1e-9 && Math.abs(p.y) < 1e-9
const NEAR = 1e-6

/** Drops zero-length straight segments (e.g. a Z right after returning to the start). */
function cleanSegs(segs: Seg[]): Seg[] {
  return segs.filter((s) => !(near(s.p0, s.p1, NEAR) && (!s.c1 || (near(s.c1, s.p0, NEAR) && near(s.c2!, s.p0, NEAR)))))
}

function reverseSeg(s: Seg): Seg {
  return s.c1 && s.c2 ? { p0: s.p1, c1: s.c2, c2: s.c1, p1: s.p0 } : { p0: s.p1, p1: s.p0 }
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
 * With `retrace`, open subpaths are walked forward then backward so the
 * outline looks like an open line instead of getting a closing edge.
 */
function subpathLoop(sp: Subpath, retrace: boolean): Loop | null {
  let segs = cleanSegs(sp.segs)
  if (!segs.length) return null
  const start = segs[0].p0
  const endsAtStart = near(segs[segs.length - 1].p1, start, NEAR)
  if (!endsAtStart && retrace) {
    segs = [...segs, ...segs.slice().reverse().map(reverseSeg)]
  }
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

/**
 * Several subpaths → one loop (art has no compound paths). Same scheme as the
 * original converter: after each subpath, return to its start, then bridge
 * back to the very first point P0 before starting the next subpath. Bridges go
 * out and back along the same line, so they enclose no area; holes then show
 * wherever the game's fill rule treats overlap as a hole.
 */
export function buildVertexLoop(subpaths: Subpath[], retrace: boolean): HwVertex[] {
  const loops = subpaths.map((sp) => subpathLoop(sp, retrace)).filter((l): l is Loop => !!l)
  if (!loops.length) return []
  if (loops.length === 1) {
    const { verts, closingIn } = loops[0]
    verts[0] = { ...verts[0], hin: closingIn }
    return verts
  }
  const P0 = loops[0].start
  const out: HwVertex[] = []
  loops.forEach((l, k) => {
    out.push(...l.verts)
    // Explicitly return to this subpath's start (carries the closing curve).
    out.push({ p: l.start, hin: l.closingIn, hout: ZERO })
    if (k > 0 && k < loops.length - 1) out.push({ p: P0, hin: ZERO, hout: ZERO })
  })
  // The game's auto-close (last → v0 = P0) is the final bridge back.
  return mergeDuplicates(out)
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

export function toHwShapes(items: ArtSource[], strokes: StrokeMode): { shapes: HwShape[]; warnings: string[] } {
  const shapes: HwShape[] = []
  let strokeOnly = 0
  let strokeWidthLost = 0
  for (const it of items) {
    const useStroke = strokes === 'outline' && !!it.stroke
    if (!it.fill && !useStroke) {
      if (it.stroke) strokeOnly++
      continue
    }
    if (useStroke && it.strokeWidth > 1.5) strokeWidthLost++
    const vertices = buildVertexLoop(it.subpaths, !it.fill && useStroke)
    const hasCurve = vertices.some((v) => !isZero(v.hin) || !isZero(v.hout))
    if (vertices.length < (hasCurve ? 2 : 3)) continue
    const paintAlpha = it.fill ? it.fill.alpha : (it.stroke?.alpha ?? 1)
    shapes.push({
      vertices,
      fill: colorOf(it.fill),
      outline: useStroke ? colorOf(it.stroke) : -1,
      opacity: Math.round(Math.max(0, Math.min(1, it.opacity * paintAlpha)) * 100),
    })
  }
  const warnings: string[] = []
  if (strokeOnly) warnings.push(`${strokeOnly} stroke-only shape(s) skipped. Set Strokes to "Thin outline" to keep them`)
  if (strokeWidthLost) warnings.push('Stroke width is not supported, so outlines are always thin')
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
  const { shapes, warnings } = toHwShapes(items, opts.strokes)
  const d = opts.decimals
  const s = opts.scale > 0 && Number.isFinite(opts.scale) ? opts.scale : 1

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
    if (opts.placement === 'centered') {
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
        `<v f="t" id="${opts.idOffset + i + 1}" n="${rel.length}" ${vAttrs}/></sh>`,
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
  if (W > 20000 || H > 10000) warnings.push('The drawing is bigger than the 20000 x 10000 stage. Lower the scale')
  return { xml, shapes: shapes.length, vertices: totalVerts, maxVertices: maxVerts, bounds: { width: W, height: H }, warnings }
}

/** Highest <v id="…"> in an existing level, to pick a safe ID offset (port of search_xml_id.py). */
export function highestArtId(levelXml: string): number {
  let max = 0
  for (const m of levelXml.matchAll(/<v\b[^>]*\bid="(-?\d+(?:\.\d+)?)"/g)) max = Math.max(max, Math.floor(Number(m[1])))
  return max
}
