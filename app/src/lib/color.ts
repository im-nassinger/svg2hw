/** CSS color → { rgb: 0xRRGGBB, alpha }. Returns null for none/transparent/unknown. */
export interface Rgba {
  rgb: number
  alpha: number
}

const NAMED: Record<string, number> = {
  black: 0x000000, white: 0xffffff, red: 0xff0000, lime: 0x00ff00, green: 0x008000,
  blue: 0x0000ff, yellow: 0xffff00, cyan: 0x00ffff, aqua: 0x00ffff, magenta: 0xff00ff,
  fuchsia: 0xff00ff, gray: 0x808080, grey: 0x808080, silver: 0xc0c0c0, maroon: 0x800000,
  olive: 0x808000, purple: 0x800080, teal: 0x008080, navy: 0x000080, orange: 0xffa500,
  pink: 0xffc0cb, brown: 0xa52a2a,
}

const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
const pack = (r: number, g: number, b: number) => (clamp255(r) << 16) | (clamp255(g) << 8) | clamp255(b)

function channel(s: string): number {
  return s.endsWith('%') ? (parseFloat(s) / 100) * 255 : parseFloat(s)
}
function alphaOf(s: string | undefined): number {
  if (s === undefined) return 1
  const v = s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s)
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1
}

let canvasCtx: CanvasRenderingContext2D | null | undefined

/** Uses the browser's own color parser for anything we don't handle directly (hsl, named, color()). */
function viaCanvas(str: string): string | null {
  if (canvasCtx === undefined) {
    canvasCtx =
      typeof document !== 'undefined' && typeof document.createElement === 'function'
        ? (document.createElement('canvas').getContext?.('2d') ?? null)
        : null
  }
  if (!canvasCtx) return null
  canvasCtx.fillStyle = '#010203'
  canvasCtx.fillStyle = str
  const out = String(canvasCtx.fillStyle)
  if (out === '#010203' && str.replace(/\s/g, '').toLowerCase() !== '#010203') return null
  return out
}

export function parseColor(input: string | null | undefined, depth = 0): Rgba | null {
  if (!input) return null
  const s = input.trim().toLowerCase()
  if (s === '' || s === 'none' || s === 'transparent') return null

  let m = /^#([0-9a-f]{3,8})$/.exec(s)
  if (m) {
    let h = m[1]
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('')
    if (h.length !== 6 && h.length !== 8) return null
    return {
      rgb: parseInt(h.slice(0, 6), 16),
      alpha: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
    }
  }
  m = /^rgba?\(([^)]*)\)$/.exec(s)
  if (m) {
    const parts = m[1].split(/[\s,/]+/).filter(Boolean)
    if (parts.length < 3) return null
    return { rgb: pack(channel(parts[0]), channel(parts[1]), channel(parts[2])), alpha: alphaOf(parts[3]) }
  }
  if (s in NAMED) return { rgb: NAMED[s], alpha: 1 }
  if (depth === 0) {
    const normalised = viaCanvas(s)
    if (normalised) return parseColor(normalised, 1)
  }
  return null
}

export const rgbToHex = (rgb: number) => '#' + rgb.toString(16).padStart(6, '0')
