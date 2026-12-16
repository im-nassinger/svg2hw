// @vitest-environment happy-dom
/**
 * Regression check against the original Python converter: for every sample
 * SVG that has an X.txt output in the original pack, compare shape count,
 * colors and the set of anchor points (after aligning the drawings).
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

    expect(ours.length).toBe(orig.length)
    expect(ours.map((s) => s.color)).toEqual(orig.map((s) => s.color))

    // Absolute anchor positions; drop the frame-padding corners (last 4 of the original, last 4 of ours).
    const abs = (s: Sh, dropTail: number) =>
      s.pts.slice(0, s.pts.length - dropTail).map(([x, y]) => [s.p0 + x, s.p1 + y] as [number, number])
    // Align: the original keeps the SVG's own offset, ours moves the top-left to (400,5200).
    const minOf = (list: Sh[], tail: number) => {
      let mx = Infinity, my = Infinity
      for (const s of list) for (const [x, y] of abs(s, tail)) { mx = Math.min(mx, x); my = Math.min(my, y) }
      return [mx, my]
    }
    const [omx, omy] = minOf(orig, 4)
    const [umx, umy] = minOf(ours, 4)
    // The sample outputs were made with various scale settings: fit it from the extents.
    const ext = (list: Sh[], tail: number, mx: number) => Math.max(...list.flatMap((s) => abs(s, tail).map(([x]) => x - mx)))
    const k = ext(orig, 4, omx) / ext(ours, 4, umx)
    // Every original anchor must have one of ours within tolerance (and vice versa).
    const tol = Math.max(0.05, 0.02 * k)
    let mismatched = 0, total = 0
    const near = (p: [number, number], list: [number, number][]) => list.some((q) => Math.abs(p[0] - q[0]) <= tol && Math.abs(p[1] - q[1]) <= tol)
    orig.forEach((o, i) => {
      const a = abs(o, 4).map(([x, y]) => [x - omx, y - omy] as [number, number])
      const b = abs(ours[i], 4).map(([x, y]) => [(x - umx) * k, (y - umy) * k] as [number, number])
      for (const p of a) { total++; if (!near(p, b)) mismatched++ }
      for (const p of b) { total++; if (!near(p, a)) mismatched++ }
    })
    expect({ file, scale: +k.toFixed(4), mismatchRatio: +(mismatched / total).toFixed(4) }).toEqual({ file, scale: +k.toFixed(4), mismatchRatio: 0 })
  })
})
