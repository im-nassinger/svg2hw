/**
 * Reads LevelXML art/polygon shapes back and draws them, using the same model
 * the converter assumes: vertices are offsets from (p0,p1), handles are
 * offsets from their vertex, p2/p3 scale the vertex extent. Drawing from the
 * XML string (not from internal data) makes the preview a round-trip check.
 */
export interface PreviewVertex {
  x: number
  y: number
  ix: number
  iy: number
  ox: number
  oy: number
}
export interface PreviewShape {
  fill: number
  outline: number
  opacity: number
  vertices: PreviewVertex[] // absolute stage coordinates (handles absolute too)
}

export function parseLevelShapes(xml: string): PreviewShape[] {
  const doc = new DOMParser().parseFromString(xml, 'text/xml')
  if (doc.getElementsByTagName('parsererror').length) return []
  const shapes: PreviewShape[] = []
  for (const sh of Array.from(doc.getElementsByTagName('sh'))) {
    const t = sh.getAttribute('t')
    if (t !== '3' && t !== '4') continue
    const v = sh.getElementsByTagName('v')[0]
    if (!v) continue
    const n = parseInt(v.getAttribute('n') ?? '0', 10)
    const raw: number[][] = []
    for (let k = 0; k < n; k++) {
      const parts = (v.getAttribute('v' + k) ?? '').split('_').map(Number)
      if (parts.length < 2 || parts.some((x) => !Number.isFinite(x))) break
      raw.push(parts)
    }
    if (raw.length < 2) continue
    const num = (a: string, def: number) => {
      const x = parseFloat(sh.getAttribute(a) ?? '')
      return Number.isFinite(x) ? x : def
    }
    const p0 = num('p0', 0), p1 = num('p1', 0), p2 = num('p2', 0), p3 = num('p3', 0)
    const xs = raw.map((r) => r[0]), ys = raw.map((r) => r[1])
    const ew = Math.max(...xs) - Math.min(...xs)
    const eh = Math.max(...ys) - Math.min(...ys)
    const sx = ew > 1e-9 && p2 > 0 ? p2 / ew : 1
    const sy = eh > 1e-9 && p3 > 0 ? p3 / eh : 1
    shapes.push({
      fill: num('p8', 0),
      outline: num('p9', -1),
      opacity: num('p10', 100),
      vertices: raw.map((r) => {
        const x = p0 + r[0] * sx
        const y = p1 + r[1] * sy
        return {
          x, y,
          ix: x + (r[2] ?? 0) * sx, iy: y + (r[3] ?? 0) * sy,
          ox: x + (r[4] ?? 0) * sx, oy: y + (r[5] ?? 0) * sy,
        }
      }),
    })
  }
  return shapes
}

const css = (c: number) => '#' + (c & 0xffffff).toString(16).padStart(6, '0')

export function drawShapes(canvas: HTMLCanvasElement, shapes: PreviewShape[], background: string) {
  const dpr = window.devicePixelRatio || 1
  const cw = canvas.clientWidth
  const ch = canvas.clientHeight
  canvas.width = Math.max(1, Math.round(cw * dpr))
  canvas.height = Math.max(1, Math.round(ch * dpr))
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = background
  ctx.fillRect(0, 0, cw, ch)
  if (!shapes.length) return

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const s of shapes) for (const v of s.vertices) {
    minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x)
    minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y)
  }
  const pad = 16
  const w = Math.max(maxX - minX, 1e-6), h = Math.max(maxY - minY, 1e-6)
  const k = Math.min((cw - 2 * pad) / w, (ch - 2 * pad) / h)
  const offX = (cw - w * k) / 2 - minX * k
  const offY = (ch - h * k) / 2 - minY * k
  ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * offX, dpr * offY)

  for (const s of shapes) {
    const vs = s.vertices
    ctx.beginPath()
    ctx.moveTo(vs[0].x, vs[0].y)
    for (let i = 1; i <= vs.length; i++) {
      const a = vs[i - 1]
      const b = vs[i % vs.length]
      const curved = a.ox !== a.x || a.oy !== a.y || b.ix !== b.x || b.iy !== b.y
      if (curved) ctx.bezierCurveTo(a.ox, a.oy, b.ix, b.iy, b.x, b.y)
      else ctx.lineTo(b.x, b.y)
    }
    ctx.closePath()
    ctx.globalAlpha = Math.max(0, Math.min(100, s.opacity)) / 100
    if (s.fill >= 0) {
      ctx.fillStyle = css(s.fill)
      ctx.fill('evenodd')
    }
    if (s.outline >= 0) {
      ctx.strokeStyle = css(s.outline)
      ctx.lineWidth = 1 / k
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
}
