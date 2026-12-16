/** SVG `transform` attribute parser (same semantics as svgpathtools.parse_transform). */
import { IDENTITY, multiply, type Matrix } from './geom'

const FN_RE = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g
const NUM_RE = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g

function single(type: string, v: number[]): Matrix | null {
  const rad = (deg: number) => (deg * Math.PI) / 180
  switch (type) {
    case 'matrix':
      return v.length === 6 ? [v[0], v[1], v[2], v[3], v[4], v[5]] : null
    case 'translate':
      return v.length === 1 || v.length === 2 ? [1, 0, 0, 1, v[0], v[1] ?? 0] : null
    case 'scale':
      return v.length === 1 || v.length === 2 ? [v[0], 0, 0, v[1] ?? v[0], 0, 0] : null
    case 'rotate': {
      if (v.length !== 1 && v.length !== 3) return null
      const c = Math.cos(rad(v[0]))
      const s = Math.sin(rad(v[0]))
      const r: Matrix = [c, s, -s, c, 0, 0]
      if (v.length === 1) return r
      const [cx, cy] = [v[1], v[2]]
      return multiply(multiply([1, 0, 0, 1, cx, cy], r), [1, 0, 0, 1, -cx, -cy])
    }
    case 'skewX':
      return v.length === 1 ? [1, 0, Math.tan(rad(v[0])), 1, 0, 0] : null
    case 'skewY':
      return v.length === 1 ? [1, Math.tan(rad(v[0])), 0, 1, 0, 0] : null
  }
  return null
}

/** Invalid pieces are skipped (identity), like svgpathtools' non-strict mode. */
export function parseTransform(str: string | null | undefined): Matrix {
  if (!str || str.trim() === 'none') return IDENTITY
  let total: Matrix = IDENTITY
  for (const m of str.matchAll(FN_RE)) {
    const vals = (m[2].match(NUM_RE) ?? []).map(Number)
    const t = single(m[1], vals)
    if (t && t.every(Number.isFinite)) total = multiply(total, t)
  }
  return total
}
