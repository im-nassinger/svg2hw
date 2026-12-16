/**
 * SVG path data ("d" attribute) parser that keeps subpaths separate.
 *
 * Modelled on svgpathtools' Path._parse_path / _tokenize_path (which in turn
 * comes from svg.path), with these differences:
 *  - output is a list of *subpaths* (svgpathtools flattens everything into one
 *    segment list, so subpath boundaries have to be guessed afterwards);
 *  - Q/T are promoted to cubics and A is converted to cubics, so consumers
 *    only see lines and cubic Béziers;
 *  - parse errors don't throw: like browsers, everything up to the first bad
 *    token is kept and the error is reported.
 */
import { arcToCubics, near, quadToCubic, type Pt, type Seg, type Subpath } from './geom'

const ARG_COUNT: Record<string, number> = {
  M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0,
}

const NUMBER_RE = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y
const SEP_RE = /[\s,]*/y
const FLAG_RE = /[01]/y

type Token = { cmd: string } | { num: number }

/**
 * Splits path data into command letters and numbers. Arc flags (the 4th and 5th
 * argument of each A/a group) are single 0/1 characters that may be written
 * without separators, e.g. "a1 1 0 0110 10" (see SVG path grammar).
 */
export function tokenize(d: string): { tokens: Token[]; error?: string } {
  const tokens: Token[] = []
  let pos = 0
  let cmd = ''
  let argIndex = 0
  while (true) {
    SEP_RE.lastIndex = pos
    SEP_RE.exec(d)
    pos = SEP_RE.lastIndex
    if (pos >= d.length) break
    const ch = d[pos]
    if (/[MmZzLlHhVvCcSsQqTtAa]/.test(ch)) {
      tokens.push({ cmd: ch })
      cmd = ch.toUpperCase()
      argIndex = 0
      pos++
      continue
    }
    let m: RegExpExecArray | null = null
    if (cmd === 'A' && (argIndex % 7 === 3 || argIndex % 7 === 4)) {
      FLAG_RE.lastIndex = pos
      m = FLAG_RE.exec(d)
    }
    if (!m) {
      NUMBER_RE.lastIndex = pos
      m = NUMBER_RE.exec(d)
    }
    if (!m) return { tokens, error: `Unexpected "${d.slice(pos, pos + 12)}" at ${pos}` }
    tokens.push({ num: parseFloat(m[0]) })
    pos += m[0].length
    argIndex++
  }
  return { tokens }
}

export interface ParseResult {
  subpaths: Subpath[]
  error?: string
}

export function parsePath(d: string): ParseResult {
  const { tokens, error: tokenError } = tokenize(d)
  const subpaths: Subpath[] = []

  let current: Pt = { x: 0, y: 0 }
  let start: Pt = { x: 0, y: 0 }
  let open = null as Subpath | null
  // Reflection sources for S/T: only valid right after C/S resp. Q/T.
  let lastCubicC2: Pt | null = null
  let lastQuadCtrl: Pt | null = null

  const finish = () => {
    if (open && open.segs.length) subpaths.push(open)
    open = null
  }
  const push = (seg: Seg) => {
    if (!open) open = { segs: [], closed: false }
    open.segs.push(seg)
  }

  let i = 0
  let cmd: string | null = null
  let error: string | undefined

  const isNum = (k: number) => k < tokens.length && 'num' in tokens[k]

  while (i < tokens.length) {
    const t = tokens[i]
    if ('cmd' in t) {
      cmd = t.cmd
      i++
    } else if (cmd === null) {
      error = i === 0 ? 'Path data must start with a command' : 'Numbers after Z'
      break
    }
    // cmd is now the command for this repetition (explicit or implicit).
    const abs: boolean = cmd === cmd!.toUpperCase()
    const C: string = cmd!.toUpperCase()
    const n = ARG_COUNT[C]
    for (let k = 0; k < n; k++) {
      if (!isNum(i + k)) {
        error = `Command "${cmd}" expects ${n} numbers`
        break
      }
    }
    if (error) break
    const a = tokens.slice(i, i + n).map((tk) => (tk as { num: number }).num)
    i += n
    const rel = (x: number, y: number): Pt => (abs ? { x, y } : { x: current.x + x, y: current.y + y })

    let nextCubicC2: Pt | null = null
    let nextQuadCtrl: Pt | null = null

    switch (C) {
      case 'M': {
        finish()
        current = rel(a[0], a[1])
        start = current
        // Further coordinate pairs after a moveto are implicit linetos.
        cmd = abs ? 'L' : 'l'
        break
      }
      case 'Z': {
        if (open) {
          if (!near(current, start)) push({ p0: current, p1: start })
          open.closed = true
        }
        finish()
        current = start
        // The next command (if not M) starts a new subpath at the same point.
        break
      }
      case 'L': {
        const p = rel(a[0], a[1])
        push({ p0: current, p1: p })
        current = p
        break
      }
      case 'H': {
        const p = { x: abs ? a[0] : current.x + a[0], y: current.y }
        push({ p0: current, p1: p })
        current = p
        break
      }
      case 'V': {
        const p = { x: current.x, y: abs ? a[0] : current.y + a[0] }
        push({ p0: current, p1: p })
        current = p
        break
      }
      case 'C': {
        const c1 = rel(a[0], a[1])
        const c2 = rel(a[2], a[3])
        const p = rel(a[4], a[5])
        push({ p0: current, c1, c2, p1: p })
        nextCubicC2 = c2
        current = p
        break
      }
      case 'S': {
        const c1 = lastCubicC2
          ? { x: 2 * current.x - lastCubicC2.x, y: 2 * current.y - lastCubicC2.y }
          : current
        const c2 = rel(a[0], a[1])
        const p = rel(a[2], a[3])
        push({ p0: current, c1, c2, p1: p })
        nextCubicC2 = c2
        current = p
        break
      }
      case 'Q': {
        const q = rel(a[0], a[1])
        const p = rel(a[2], a[3])
        push(quadToCubic(current, q, p))
        nextQuadCtrl = q
        current = p
        break
      }
      case 'T': {
        const q: Pt = lastQuadCtrl
          ? { x: 2 * current.x - lastQuadCtrl.x, y: 2 * current.y - lastQuadCtrl.y }
          : current
        const p = rel(a[0], a[1])
        push(quadToCubic(current, q, p))
        nextQuadCtrl = q
        current = p
        break
      }
      case 'A': {
        const p = rel(a[5], a[6])
        for (const s of arcToCubics(current, a[0], a[1], a[2], a[3] !== 0, a[4] !== 0, p)) push(s)
        current = p
        break
      }
    }
    lastCubicC2 = nextCubicC2
    lastQuadCtrl = nextQuadCtrl
    if (C === 'Z') {
      cmd = null
    }
  }
  finish()
  return { subpaths, error: error ?? tokenError }
}

/** Build path data for basic shapes so everything goes through one parser. */
export const shapeToPathData = {
  rect(x: number, y: number, w: number, h: number, rxIn: number | null, ryIn: number | null): string {
    if (!(w > 0) || !(h > 0)) return ''
    let rx = rxIn ?? ryIn ?? 0
    let ry = ryIn ?? rxIn ?? 0
    rx = Math.min(Math.max(rx, 0), w / 2)
    ry = Math.min(Math.max(ry, 0), h / 2)
    if (rx === 0 || ry === 0) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`
    return (
      `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}` +
      `V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}` +
      `H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}` +
      `V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`
    )
  },
  ellipse(cx: number, cy: number, rx: number, ry: number): string {
    if (!(rx > 0) || !(ry > 0)) return ''
    return (
      `M${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx} ${cy + ry}` +
      `A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx} ${cy - ry}` +
      `A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}Z`
    )
  },
  line(x1: number, y1: number, x2: number, y2: number): string {
    return `M${x1} ${y1}L${x2} ${y2}`
  },
  poly(points: string, close: boolean): string {
    const nums = points.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g)?.map(Number) ?? []
    if (nums.length < 4) return ''
    let d = `M${nums[0]} ${nums[1]}`
    for (let k = 2; k + 1 < nums.length; k += 2) d += `L${nums[k]} ${nums[k + 1]}`
    return close ? d + 'Z' : d
  },
}
