// @vitest-environment happy-dom
/**
 * Regression check against the original Python converter: for every sample
 * SVG that has an X.txt output in the original pack, check the colors and
 * that every original anchor point is kept (after aligning the drawings). Shape counts differ
 * on purpose: the original joins every subpath of a path into one shape, which
 * earcut (the game's fill) can't fill correctly; we make one shape per outer
 * ring with its holes.
 * Skipped when the original pack isn't present.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildLevelXml, DEFAULT_OPTIONS } from './levelxml'
import { extractSvg } from './svgExtract'

const DIR = join(__dirname, '../../../original/HappyWheelsImageConverter_v2.3')
const samples = existsSync(DIR)
  ? readdirSync(DIR).filter((f) => f.endsWith('.svg') && existsSync(join(DIR, f.replace(/\.svg$/, '.txt'))))
  : []

interface Sh { p0: number; p1: number; color: number; pts: [number, number][] }
function shapes(xml: string): Sh[] {
  const out: Sh[] = []
  for (const m of xml.matchAll(/<sh t="4"[^>]*?p0="([^"]+)" p1="([^"]+)"[^>]*?p8="([^"]+)"[^>]*>\s*<v ([^/]*)\/>/g)) {
    const pts = [...m[4].matchAll(/ v\d+="([^"]+)"/g)].map((v) => v[1].split('_').map(Number)).map((a) => [a[0], a[1]] as [number, number])
    out.push({ p0: +m[1], p1: +m[2], color: +m[3], pts })
  }
  return out
}

describe.skipIf(!samples.length)('original sample outputs', () => {
  it.each(samples)('%s matches the original converter', (file) => {
    const svgText = readFileSync(join(DIR, file), 'utf8')
    const orig = shapes(readFileSync(join(DIR, file.replace(/\.svg$/, '.txt')), 'utf8'))
    const { items } = extractSvg(svgText, { computedStyles: false })
    const ours = shapes(buildLevelXml(items, { ...DEFAULT_OPTIONS, placement: 'shared' }).xml)

    const colorsOf = (list: Sh[]) => [...new Set(list.map((s) => s.color))].sort((a, b) => a - b)
    expect(colorsOf(ours)).toEqual(colorsOf(orig))

    // Original anchors (absolute; drop its 4 frame-padding corners) against our
    // parsed anchors. Our XML also holds bridge ends, which may lie outside the
    // anchors' extent on curves, so the parsed geometry is the fair reference.
    const a0 = orig.flatMap((o) => o.pts.slice(0, o.pts.length - 4).map(([x, y]) => [o.p0 + x, o.p1 + y] as [number, number]))
    const b0 = items.flatMap((it) => it.subpaths.flatMap((sp) => sp.segs.flatMap((sg) => [sg.p0, sg.p1]))).map((p) => [p.x, p.y] as [number, number])
    const minOf = (list: [number, number][]) => [Math.min(...list.map((p) => p[0])), Math.min(...list.map((p) => p[1]))]
    const [omx, omy] = minOf(a0)
    const [umx, umy] = minOf(b0)
    // The sample outputs were made with various scale settings: fit it from the extents.
    const k = Math.max(...a0.map((p) => p[0] - omx)) / Math.max(...b0.map((p) => p[0] - umx))
    const tol = Math.max(0.05, 0.02 * k)
    const a = a0.map(([x, y]) => [x - omx, y - omy] as [number, number])
    const b = b0.map(([x, y]) => [(x - umx) * k, (y - umy) * k] as [number, number])
    // Grid lookup: cells of size tol, so a match is in the same or a neighbouring cell.
    const grid = (list: [number, number][]) => {
      const cells = new Map<string, [number, number][]>()
      for (const p of list) {
        const key = `${Math.floor(p[0] / tol)},${Math.floor(p[1] / tol)}`
        const cell = cells.get(key)
        if (cell) cell.push(p)
        else cells.set(key, [p])
      }
      return cells
    }
    const near = (p: [number, number], cells: Map<string, [number, number][]>) => {
      const cx = Math.floor(p[0] / tol), cy = Math.floor(p[1] / tol)
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const cell = cells.get(`${cx + dx},${cy + dy}`)
        if (cell?.some((q) => Math.abs(p[0] - q[0]) <= tol && Math.abs(p[1] - q[1]) <= tol)) return true
      }
      return false
    }
    const gridA = grid(a), gridB = grid(b)
    let mismatched = 0, total = 0
    for (const p of a) { total++; if (!near(p, gridB)) mismatched++ }
    for (const p of b) { total++; if (!near(p, gridA)) mismatched++ }
    expect({ file, scale: +k.toFixed(4), mismatchRatio: +(mismatched / total).toFixed(4) }).toEqual({ file, scale: +k.toFixed(4), mismatchRatio: 0 })
  })
})
