/**
 * Walks an SVG document and returns every visible filled/stroked shape as
 * absolute-coordinate subpaths (all transforms baked in) with resolved paint.
 *
 * Styles: when running in a browser the SVG is mounted (sanitised) inside a
 * closed shadow root so getComputedStyle resolves the full CSS cascade
 * (<style> classes, inheritance, currentColor) without leaking styles into the
 * page. Without a live DOM (tests) a manual attribute/inline-style resolver is used.
 */
import { parseColor, type Rgba } from './color'
import { IDENTITY, multiply, transformSubpaths, type Matrix, type Subpath } from './geom'
import { averageStopColor, type Gradient } from './gradient'
import { parsePath, shapeToPathData } from './pathParser'
import { readGradient, readStops, type GradientReader, type PaintTarget } from './svgGradient'
import { parseTransform } from './transform'

export type FillRule = 'nonzero' | 'evenodd'
export type LineCap = 'butt' | 'round' | 'square'
export type LineJoin = 'miter' | 'round' | 'bevel'

/**
 * Stroke geometry is kept in the element's own user space with its transform,
 * because SVG strokes are drawn before the transform: a scaled or skewed
 * element gets a scaled or skewed pen. Outlining in local space and then
 * transforming the outline is exact.
 */
export interface StrokeStyle {
  /** Alpha already includes stroke-opacity. */
  paint: Rgba
  /** Width in local units. */
  width: number
  cap: LineCap
  join: LineJoin
  miterLimit: number
  /** Dash lengths in local units, already doubled when odd; empty = solid. */
  dashes: number[]
  dashOffset: number
  localSubpaths: Subpath[]
  transform: Matrix
}

/** Absolute subpaths the fill is cut to (from a mask). */
export type ClipShape = {
  subpaths: Subpath[]
  fillRule: FillRule
}

export interface ArtSource {
  /** Absolute subpaths (transforms baked in), used for the fill. */
  subpaths: Subpath[]
  /** Fill color; alpha already includes fill-opacity. null = no fill. For a gradient: the average of its stops. */
  fill: Rgba | null
  /** The fill's gradient, when it has one; `fill` is then its average. */
  fillGradient: Gradient | null
  clip: ClipShape | null
  fillRule: FillRule
  stroke: StrokeStyle | null
  /** Product of element + ancestor `opacity`. */
  opacity: number
  tag: string
}

export interface Extracted {
  items: ArtSource[]
  warnings: string[]
  /** Root viewBox, if any. */
  viewBox: { x: number; y: number; width: number; height: number } | null
  /** Root width/height in px, if given with absolute units. */
  declaredSize: { width: number; height: number } | null
}

const XLINK = 'http://www.w3.org/1999/xlink'

/** Subtrees that never render directly. */
const SKIP = new Set([
  'defs', 'symbol', 'clipPath', 'mask', 'marker', 'pattern', 'linearGradient', 'radialGradient',
  'filter', 'metadata', 'title', 'desc', 'style', 'script', 'namedview', 'sodipodi:namedview',
])
const UNSUPPORTED: Record<string, string> = {
  text: 'text (convert text to paths first)',
  image: 'embedded images',
  foreignObject: 'foreignObject',
}
const GEOMETRY = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon'])

interface StyleCtx {
  fill: string
  'fill-opacity': string
  'fill-rule': string
  stroke: string
  'stroke-opacity': string
  'stroke-width': string
  'stroke-linecap': string
  'stroke-linejoin': string
  'stroke-miterlimit': string
  'stroke-dasharray': string
  'stroke-dashoffset': string
  visibility: string
  color: string
}
const ROOT_CTX: StyleCtx = {
  fill: 'black',
  'fill-opacity': '1',
  'fill-rule': 'nonzero',
  stroke: 'none',
  'stroke-opacity': '1',
  'stroke-width': '1',
  'stroke-linecap': 'butt',
  'stroke-linejoin': 'miter',
  'stroke-miterlimit': '4',
  'stroke-dasharray': 'none',
  'stroke-dashoffset': '0',
  visibility: 'visible',
  color: 'black',
}
const INHERITED = Object.keys(ROOT_CTX) as (keyof StyleCtx)[]

function own(el: Element, prop: string): string | null {
  const inline = (el as SVGElement).style?.getPropertyValue?.(prop)
  if (inline) return inline.trim()
  const attr = el.getAttribute(prop)
  return attr !== null && attr.trim() !== '' ? attr.trim() : null
}

/** Removes anything that could run code or load resources when mounted. */
function sanitize(root: Element) {
  root.querySelectorAll('script, foreignObject, iframe, image, audio, video, animate, set, animateTransform, animateMotion')
    .forEach((n) => n.remove())
  const all = [root, ...Array.from(root.querySelectorAll('*'))]
  for (const el of all) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase()
      if (name.startsWith('on')) el.removeAttribute(attr.name)
      else if ((name === 'href' || name === 'xlink:href') && !attr.value.trim().startsWith('#'))
        el.removeAttribute(attr.name)
    }
  }
  root.querySelectorAll('style').forEach((s) => {
    s.textContent = (s.textContent ?? '').replace(/@import[^;]*;?/gi, '').replace(/url\(\s*['"]?(?!#)[^)]*\)/gi, 'none')
  })
}

function parseOpacity(v: string | null | undefined): number {
  if (!v) return 1
  const t = v.trim()
  const f = t.endsWith('%') ? parseFloat(t) / 100 : parseFloat(t)
  return Number.isFinite(f) ? Math.max(0, Math.min(1, f)) : 1
}

function num(el: Element, name: string, fallback = 0): number {
  const v = parseFloat(el.getAttribute(name) ?? '')
  return Number.isFinite(v) ? v : fallback
}
function optNum(el: Element, name: string): number | null {
  const raw = el.getAttribute(name)
  if (raw === null || raw.trim() === '' || raw.trim() === 'auto') return null
  const v = parseFloat(raw)
  return Number.isFinite(v) ? v : null
}

function geometryData(el: Element): string {
  switch (el.localName) {
    case 'path':
      return el.getAttribute('d') ?? ''
    case 'rect':
      return shapeToPathData.rect(num(el, 'x'), num(el, 'y'), num(el, 'width'), num(el, 'height'), optNum(el, 'rx'), optNum(el, 'ry'))
    case 'circle': {
      const r = num(el, 'r')
      return shapeToPathData.ellipse(num(el, 'cx'), num(el, 'cy'), r, r)
    }
    case 'ellipse':
      return shapeToPathData.ellipse(num(el, 'cx'), num(el, 'cy'), num(el, 'rx'), num(el, 'ry'))
    case 'line':
      return shapeToPathData.line(num(el, 'x1'), num(el, 'y1'), num(el, 'x2'), num(el, 'y2'))
    case 'polyline':
      return shapeToPathData.poly(el.getAttribute('points') ?? '', false)
    case 'polygon':
      return shapeToPathData.poly(el.getAttribute('points') ?? '', true)
  }
  return ''
}

function parseLength(v: string | null): number | null {
  if (!v) return null
  const m = /^\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*(px|pt|pc|mm|cm|in)?\s*$/i.exec(v)
  if (!m) return null
  const k = { px: 1, pt: 4 / 3, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 }[(m[2] ?? 'px').toLowerCase() as 'px']
  return parseFloat(m[1]) * k
}

function parseStrokeLength(value: string): number {
  const length = parseLength(value)
  if (length !== null) return length
  const plain = parseFloat(value)
  if (Number.isFinite(plain)) return plain
  return NaN
}

function parseDashes(value: string): number[] {
  const trimmed = value.trim()
  if (trimmed === '' || trimmed === 'none') return []
  const lengths = trimmed.split(/[\s,]+/).filter(Boolean).map(parseStrokeLength)
  const invalid = lengths.some((length) => !Number.isFinite(length) || length < 0)
  if (invalid) return []
  const total = lengths.reduce((sum, length) => sum + length, 0)
  if (total <= 0) return []
  // An odd list repeats once to make it even (SVG spec).
  if (lengths.length % 2 === 1) return [...lengths, ...lengths]
  return lengths
}

function asCap(value: string): LineCap {
  if (value === 'round' || value === 'square') return value
  return 'butt'
}

function asJoin(value: string): LineJoin {
  if (value === 'round' || value === 'bevel') return value
  // miter-clip and arcs (SVG 2) have no outliner equivalent; miter is closest.
  return 'miter'
}

function strokeStyle(paint: Rgba, ctx: StyleCtx, localSubpaths: Subpath[], transform: Matrix): StrokeStyle | null {
  const width = parseStrokeLength(ctx['stroke-width'])
  if (!(width > 0)) return null
  const miterLimit = parseFloat(ctx['stroke-miterlimit'])
  const dashOffset = parseStrokeLength(ctx['stroke-dashoffset'])
  return {
    paint,
    width,
    cap: asCap(ctx['stroke-linecap']),
    join: asJoin(ctx['stroke-linejoin']),
    miterLimit: miterLimit >= 1 ? miterLimit : 4,
    dashes: parseDashes(ctx['stroke-dasharray']),
    dashOffset: Number.isFinite(dashOffset) ? dashOffset : 0,
    localSubpaths,
    transform,
  }
}

type MaskEffect = {
  clip: ClipShape
  /** The mask's average value, 0..1. */
  value: number
  /** When the mask shape has a gradient: its stops' alpha is the mask value. */
  gradient: Gradient | null
}

type MaskShape = {
  element: Element
  transform: Matrix
  ctx: StyleCtx
  opacity: number
}

function paintUrl(value: string) {
  const match = /^url\(\s*['"]?#([^'")]+)['"]?\s*\)\s*(.*)$/.exec(value)
  if (!match) return null
  return { id: match[1], fallback: match[2] }
}

/** Luminance mask value of a color: sRGB luminance times alpha. */
function maskValue(color: Rgba) {
  const red = ((color.rgb >> 16) & 255) / 255
  const green = ((color.rgb >> 8) & 255) / 255
  const blue = (color.rgb & 255) / 255
  const luminance = 0.2125 * red + 0.7154 * green + 0.0721 * blue
  return luminance * color.alpha
}

function applyMask(mask: MaskEffect, fill: Rgba | null, fillGradient: Gradient | null) {
  if (!fill) return { fill, fillGradient }
  if (fillGradient) {
    // Two gradients can't be banded at once: the mask's average is used.
    const stops = fillGradient.stops.map((stop) => ({
      offset: stop.offset,
      color: { rgb: stop.color.rgb, alpha: stop.color.alpha * mask.value },
    }))
    return { fill: averageStopColor(stops), fillGradient: { ...fillGradient, stops } }
  }
  if (mask.gradient) {
    const stops = mask.gradient.stops.map((stop) => ({
      offset: stop.offset,
      color: { rgb: fill.rgb, alpha: fill.alpha * stop.color.alpha },
    }))
    return { fill: averageStopColor(stops), fillGradient: { ...mask.gradient, stops } }
  }
  return { fill: { rgb: fill.rgb, alpha: fill.alpha * mask.value }, fillGradient: null }
}

function viewportSize(root: Element) {
  const box = (root.getAttribute('viewBox') ?? '').split(/[\s,]+/).filter(Boolean).map(Number)
  const hasBox = box.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0
  if (hasBox) return { width: box[2], height: box[3] }
  const width = parseLength(root.getAttribute('width')) ?? 300
  const height = parseLength(root.getAttribute('height')) ?? 150
  return { width, height }
}

export interface ExtractOptions {
  /** Resolve styles with getComputedStyle (full CSS cascade). Default: true when a DOM is available. */
  computedStyles?: boolean
}

export function extractSvg(svgText: string, options: ExtractOptions = {}): Extracted {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml')
  const parseErr = doc.getElementsByTagName('parsererror')[0]
  const root = doc.documentElement
  if (parseErr || !root || root.localName !== 'svg') {
    throw new Error('Not a valid SVG file' + (parseErr ? ': ' + (parseErr.textContent ?? '').trim().split('\n')[0] : ''))
  }
  const warnings: string[] = []
  const counts = new Map<string, number>()
  const note = (msg: string) => counts.set(msg, (counts.get(msg) ?? 0) + 1)

  // sanitize() removes these before the walk could see them, so count them first.
  for (const removed of ['image', 'foreignObject']) {
    const found = root.getElementsByTagName(removed).length
    for (let i = 0; i < found; i++) note(`Ignored ${UNSUPPORTED[removed]}`)
  }
  sanitize(root)

  // Mount in a closed shadow root for computed styles (browser only).
  let host: HTMLElement | null = null
  let liveRoot: Element = root
  let lookupRoot: { getElementById(id: string): Element | null } | null = null
  const canCompute =
    options.computedStyles !== false &&
    typeof document !== 'undefined' &&
    typeof window !== 'undefined' &&
    typeof window.getComputedStyle === 'function' &&
    typeof HTMLElement !== 'undefined' &&
    typeof HTMLElement.prototype.attachShadow === 'function'
  if (canCompute) {
    host = document.createElement('div')
    host.setAttribute('aria-hidden', 'true')
    Object.assign(host.style, {
      position: 'fixed', left: '-100000px', top: '0', width: '10px', height: '10px',
      overflow: 'hidden', pointerEvents: 'none',
      // An SVG opened on its own inherits black, not this page's text color
      // (currentColor would otherwise pick up the app's ink).
      color: '#000',
    })
    const shadow = host.attachShadow({ mode: 'closed' })
    liveRoot = document.importNode(root, true) as Element
    shadow.appendChild(liveRoot)
    document.body.appendChild(host)
    lookupRoot = shadow
  }
  const byId = (id: string): Element | null =>
    lookupRoot ? lookupRoot.getElementById(id) : liveRoot.querySelector(`[id="${CSS?.escape ? CSS.escape(id) : id}"]`)

  const computed = (el: Element): CSSStyleDeclaration | null =>
    canCompute && el.isConnected ? window.getComputedStyle(el) : null

  function resolveCtx(el: Element, parent: StyleCtx, useComputed: boolean): StyleCtx {
    const ctx = { ...parent }
    const cs = useComputed ? computed(el) : null
    for (const p of INHERITED) {
      const v = cs ? cs.getPropertyValue(p) : own(el, p)
      if (v && v !== 'inherit') ctx[p] = v.trim()
    }
    return ctx
  }

  const gradientReader: GradientReader = {
    byId,
    computedStopValue: (stop, property) => {
      const cs = computed(stop)
      if (!cs) return null
      const value = cs.getPropertyValue(property)
      if (!value) return null
      return value.trim()
    },
    viewport: viewportSize(root),
  }

  function paint(value: string, ctx: StyleCtx, opacityProp: string, kind: 'fill' | 'stroke'): Rgba | null {
    const v = value.trim()
    if (v === 'none' || v === '') return null
    const op = parseOpacity(opacityProp)
    const url = paintUrl(v)
    if (url) {
      const stops = readStops(url.id, gradientReader, op)
      if (stops?.length) {
        if (kind === 'stroke') note('Gradient strokes were replaced by their average color')
        return averageStopColor(stops)
      }
      const fb = url.fallback ? parseColor(url.fallback) : null
      if (fb) return { rgb: fb.rgb, alpha: fb.alpha * op }
      note('Unsupported paint servers (patterns) were drawn black')
      return { rgb: 0, alpha: op }
    }
    const c = v === 'currentcolor' || v === 'currentColor' ? parseColor(ctx.color) : parseColor(v)
    if (!c) return null
    return { rgb: c.rgb, alpha: c.alpha * op }
  }

  function fillGradientOf(value: string, opacityProp: string, target: PaintTarget): Gradient | null {
    const url = paintUrl(value.trim())
    if (!url) return null
    return readGradient(url.id, gradientReader, target, parseOpacity(opacityProp))
  }

  /**
   * A mask holding one filled shape: the masked element is cut to that shape,
   * and its opacity is multiplied by the shape's luminance times alpha (a
   * gradient there becomes an opacity gradient). Anything else is ignored.
   */
  function readMask(id: string, local: Matrix): MaskEffect | null {
    const mask = byId(id)
    if (!mask || mask.localName !== 'mask') return null
    if (mask.getAttribute('maskContentUnits') === 'objectBoundingBox') {
      note('Ignored masks with maskContentUnits="objectBoundingBox"')
      return null
    }
    const found = maskShapes(mask, local, ROOT_CTX)
    if (found.length !== 1) {
      note('Ignored masks that hold more than one shape')
      return null
    }
    const { element, transform, ctx, opacity } = found[0]
    const { subpaths } = parsePath(geometryData(element))
    if (!subpaths.length) return null
    const clip: ClipShape = {
      subpaths: transformSubpaths(subpaths, transform),
      fillRule: ctx['fill-rule'] === 'evenodd' ? 'evenodd' : 'nonzero',
    }
    const fill = paint(ctx.fill, ctx, ctx['fill-opacity'], 'fill')
    if (!fill) return { clip, value: 0, gradient: null }

    const gradient = fillGradientOf(ctx.fill, ctx['fill-opacity'], { localSubpaths: subpaths, transform })
    if (!gradient) return { clip, value: maskValue(fill) * opacity, gradient: null }
    const stops = gradient.stops.map((stop) => ({
      offset: stop.offset,
      color: { rgb: 0xffffff, alpha: maskValue(stop.color) * opacity },
    }))
    const average = averageStopColor(stops)
    return { clip, value: average.alpha, gradient: { ...gradient, stops } }
  }

  function maskShapes(parent: Element, m: Matrix, parentCtx: StyleCtx): MaskShape[] {
    const found: MaskShape[] = []
    for (const child of Array.from(parent.children)) {
      const tag = child.localName
      if (SKIP.has(tag) && tag !== 'mask') continue
      const ctx = resolveCtx(child, parentCtx, true)
      const local = multiply(m, parseTransform(child.getAttribute('transform')))
      const cs = computed(child)
      const opacity = parseOpacity(cs ? cs.getPropertyValue('opacity') : own(child, 'opacity'))
      if (GEOMETRY.has(tag)) {
        found.push({ element: child, transform: local, ctx, opacity })
        continue
      }
      for (const inner of maskShapes(child, local, ctx)) found.push({ ...inner, opacity: inner.opacity * opacity })
    }
    return found
  }

  function maskReference(el: Element, cs: CSSStyleDeclaration | null) {
    const value = own(el, 'mask') ?? cs?.getPropertyValue('mask-image') ?? null
    if (!value || value === 'none') return null
    return paintUrl(value.trim())?.id ?? null
  }

  const items: ArtSource[] = []

  function walk(el: Element, m: Matrix, parentCtx: StyleCtx, parentOpacity: number, viaUse: boolean, depth: number, parentMask: MaskEffect | null) {
    if (depth > 64) return
    const tag = el.localName
    if (SKIP.has(tag) || SKIP.has(el.tagName)) return
    if (tag in UNSUPPORTED) {
      note(`Ignored ${UNSUPPORTED[tag]}`)
      return
    }
    // Elements reached through <use> live in <defs>; their computed style would
    // inherit from the wrong place, so resolve them manually from the <use>.
    const cs = viaUse ? null : computed(el)
    const display = cs ? cs.getPropertyValue('display') : own(el, 'display')
    if (display === 'none') return
    const ctx = resolveCtx(el, parentCtx, !viaUse)
    const opacity = parentOpacity * parseOpacity(cs ? cs.getPropertyValue('opacity') : own(el, 'opacity'))
    const local = multiply(m, parseTransform(el.getAttribute('transform')))
    const maskId = maskReference(el, cs)
    let mask = parentMask
    if (maskId) mask = readMask(maskId, local) ?? parentMask

    if (GEOMETRY.has(tag)) {
      if (ctx.visibility === 'hidden' || ctx.visibility === 'collapse') return
      const { subpaths, error } = parsePath(geometryData(el))
      if (error) note('Some path data had errors (drawn up to the error)')
      if (!subpaths.length) return
      let fill = paint(ctx.fill, ctx, ctx['fill-opacity'], 'fill')
      let fillGradient: Gradient | null = null
      if (fill) fillGradient = fillGradientOf(ctx.fill, ctx['fill-opacity'], { localSubpaths: subpaths, transform: local })
      let strokePaint = paint(ctx.stroke, ctx, ctx['stroke-opacity'], 'stroke')
      if (mask) {
        const masked = applyMask(mask, fill, fillGradient)
        fill = masked.fill
        fillGradient = masked.fillGradient
        if (strokePaint) strokePaint = { rgb: strokePaint.rgb, alpha: strokePaint.alpha * mask.value }
      }
      const stroke = strokePaint ? strokeStyle(strokePaint, ctx, subpaths, local) : null
      if (!fill && !stroke) return
      items.push({
        subpaths: transformSubpaths(subpaths, local),
        fill,
        fillGradient,
        clip: mask?.clip ?? null,
        fillRule: ctx['fill-rule'] === 'evenodd' ? 'evenodd' : 'nonzero',
        stroke,
        opacity,
        tag,
      })
      return
    }

    if (tag === 'use') {
      const href = el.getAttribute('href') ?? el.getAttributeNS(XLINK, 'href')
      const target = href?.startsWith('#') ? byId(href.slice(1)) : null
      if (!target || target === el || target.contains(el)) return
      const mm = multiply(local, [1, 0, 0, 1, num(el, 'x'), num(el, 'y')])
      if (target.localName === 'symbol') {
        for (const c of Array.from(target.children)) walk(c, mm, ctx, opacity, true, depth + 1, mask)
      } else {
        // Walk the target itself; walk() only skips by the element's own tag,
        // so a target inside <defs> is still drawn.
        walk(target, mm, ctx, opacity, true, depth + 1, mask)
      }
      return
    }

    if (tag === 'svg') {
      const mm = multiply(local, [1, 0, 0, 1, num(el, 'x'), num(el, 'y')])
      for (const c of Array.from(el.children)) walk(c, mm, ctx, opacity, viaUse, depth + 1, mask)
      return
    }

    // g, a, switch and unknown containers.
    for (const c of Array.from(el.children)) walk(c, local, ctx, opacity, viaUse, depth + 1, mask)
  }

  try {
    const rootCtx = resolveCtx(liveRoot, ROOT_CTX, true)
    for (const c of Array.from(liveRoot.children)) walk(c, IDENTITY, rootCtx, 1, false, 0, null)
  } finally {
    host?.remove()
  }

  for (const [msg, n] of counts) warnings.push(n > 1 && msg.startsWith('Ignored') ? `${msg} (${n} times)` : msg)

  const vb = (root.getAttribute('viewBox') ?? '').split(/[\s,]+/).filter(Boolean).map(Number)
  const viewBox = vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0
    ? { x: vb[0], y: vb[1], width: vb[2], height: vb[3] } : null
  const w = parseLength(root.getAttribute('width'))
  const h = parseLength(root.getAttribute('height'))
  return { items, warnings, viewBox, declaredSize: w && h ? { width: w, height: h } : null }
}
