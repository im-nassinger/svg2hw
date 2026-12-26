import { describe, expect, it } from 'vitest'
import { fillShapes } from './fillShapes'
import { flattenSubpath } from './flatten'
import { segmentsOfLoop, type HwVertex } from './hwVertex'
import { parsePath } from './pathParser'

const fill = (d: string, rule: 'nonzero' | 'evenodd' = 'nonzero') => fillShapes(parsePath(d).subpaths, rule, 0.1)
const anchors = (loop: HwVertex[]) => loop.map((v) => `${v.p.x},${v.p.y}`)
function loopArea(loop: HwVertex[]) {
  let doubled = 0
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i].p
    const b = loop[(i + 1) % loop.length].p
    doubled += a.x * b.y - b.x * a.y
  }
  return doubled / 2
}

describe('fillShapes', () => {
  it('a small fold of the outline over its own body is rebuilt, or the game would leave it hollow', () => {
    // The bottom edge loops once around a 10 by 10 square inside the shape, the same way round
    // as the outline: nonzero fills it twice, even-odd not at all. It is only 0.01% of the area.
    const { loops, flattened } = fill('M0 0 H1000 V1000 H600 H500 V990 H600 V1000 H0 Z')
    expect(flattened).toBe(true)
    expect(Math.abs(loopArea(loops[0]))).toBeCloseTo(1000000, -1)
  })

  it('closed square: one vertex per corner', () => {
    const { loops } = fill('M0 0 H10 V10 H0 Z')
    expect(loops).toHaveLength(1)
    expect(anchors(loops[0])).toEqual(['0,0', '10,0', '10,10', '0,10'])
  })

  it('handles are relative to their vertex; the closing curve goes on v0', () => {
    const [loop] = fill('M0 0 C0 -5 10 -5 10 0 C10 5 0 5 0 0 Z').loops
    expect(loop).toHaveLength(2)
    expect(loop[0].hout).toEqual({ x: 0, y: -5 })
    expect(loop[1].hin).toEqual({ x: 0, y: -5 })
    expect(loop[1].hout).toEqual({ x: 0, y: 5 })
    expect(loop[0].hin).toEqual({ x: 0, y: 5 })
  })

  it('an open subpath is closed with a straight edge', () => {
    const [loop] = fill('M0 0 L10 0 L10 10').loops
    expect(anchors(loop)).toEqual(['0,0', '10,0', '10,10'])
  })

  it('evenodd: the hole goes in as drawn, bridged straight left from its leftmost point', () => {
    const { loops, flattened } = fill('M0 0 H10 V10 H0 Z M3 3 H7 V7 H3 Z', 'evenodd')
    expect(flattened).toBe(false)
    expect(loops).toHaveLength(1)
    // The ray from the hole's leftmost point (3,3) hits the left edge at (0,3).
    expect(anchors(loops[0])).toEqual([
      '0,0', '10,0', '10,10', '0,10', '0,3', '3,3', '7,3', '7,7', '3,7', '3,3', '0,3',
    ])
  })

  it('a bridge that lands inside a curve splits it without changing its shape', () => {
    const { loops } = fill('M0 50 C0 -16 100 -16 100 50 C100 116 0 116 0 50 Z M40 40 H60 V60 H40 Z', 'evenodd')
    const [loop] = loops
    // Outer circle-ish: 2 anchors; the ray from (40,40) splits the left curve: +1, bridge back: +1.
    expect(loop.length).toBe(2 + 2 + 5)
    const bridge = loop.find((v) => v.p.y === 40 && v.p.x < 40)
    expect(bridge).toBeDefined()
    expect(bridge!.p.x).toBeGreaterThan(0)
  })

  it('nonzero: a same-direction inner subpath adds nothing', () => {
    const { loops } = fill('M0 0 H10 V10 H0 Z M3 3 H7 V7 H3 Z', 'nonzero')
    expect(loops).toHaveLength(1)
    expect(loops[0]).toHaveLength(4)
  })

  it('nonzero: an opposite-direction inner subpath is a hole', () => {
    const { loops } = fill('M0 0 H10 V10 H0 Z M3 3 V7 H7 V3 Z', 'nonzero')
    expect(loops).toHaveLength(1)
    expect(Math.abs(loopArea(loops[0]))).toBe(100 - 16)
  })

  it('all subpaths of a path go into one loop', () => {
    expect(fill('M0 0 H10 V10 H0 Z M20 0 H30 V10 H20 Z').loops).toHaveLength(1)
    const island = fill('M0 0 H30 V30 H0 Z M5 5 H25 V25 H5 Z M10 10 H20 V20 H10 Z', 'evenodd')
    expect(island.loops).toHaveLength(1)
    // Each joined ring: bridge end on the edge, its 4 corners, back to its start, back to the edge.
    expect(island.loops[0].length).toBe(4 + 7 + 7)
  })

  it('evenodd paths that cross keep their curves: the game fills them even-odd too', () => {
    expect(fill('M0 0 H10 V10 H0 Z M5 5 H15 V15 H5 Z', 'evenodd').flattened).toBe(false)
  })

  it('nonzero paths that cross fall back to the exact outline', () => {
    const { loops, flattened } = fill('M0 0 H10 V10 H0 Z M5 5 H15 V15 H5 Z', 'nonzero')
    expect(flattened).toBe(true)
    expect(loops).toHaveLength(1)
    // Union of the two squares: 8 corners, one loop.
    expect(loops[0]).toHaveLength(8)
  })

  it('a self-crossing nonzero loop (figure eight) falls back too', () => {
    expect(fill('M0 0 L10 10 L10 0 L0 10 Z').flattened).toBe(true)
  })

  it('the fallback keeps a thin shape\'s width: its fit tolerance shrinks with the thickness', () => {
    // A reed leaf about 1 unit wide and 38 long from a real drawing, drawn twice 0.02 apart: the
    // copies overlap, which even-odd would leave hollow, so the outline is rebuilt.
    const d =
      'M239.03 352.9C238.193 348.834 233.281 317.077 233.794 315.423L234.382 315.421L234.911 316.244' +
      'C234.963 317.827 235.116 319.311 235.363 320.876C237.01 331.394 238.22 342.092 240.096 352.566L239.413 353.873L239.03 352.9Z'
    const leaf = parsePath(d).subpaths[0]
    const shift = (point: { x: number; y: number }) => ({ x: point.x + 0.02, y: point.y })
    const shiftedSegments = leaf.segs.map((segment) => ({
      p0: shift(segment.p0),
      p1: shift(segment.p1),
      ...(segment.c1 && segment.c2 ? { c1: shift(segment.c1), c2: shift(segment.c2) } : {}),
    }))
    const shiftedLeaf = { ...leaf, segs: shiftedSegments }
    const tolerance = 0.25
    const { loops, flattened } = fillShapes([leaf, shiftedLeaf], 'nonzero', tolerance)
    expect(flattened).toBe(true)
    const fitted = flattenSubpath({ segs: segmentsOfLoop(loops[0]), closed: true }, 0.001)
    const source = flattenSubpath(parsePath(d).subpaths[0], 0.001)
    const outline = source!.points
    const distanceToSource = (point: { x: number; y: number }) => {
      let nearest = Infinity
      for (let i = 0; i < outline.length; i++) {
        const a = outline[i]
        const b = outline[(i + 1) % outline.length]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
        nearest = Math.min(nearest, Math.hypot(point.x - a.x - t * dx, point.y - a.y - t * dy))
      }
      return nearest
    }
    const worst = Math.max(...fitted!.points.map(distanceToSource))
    expect(worst).toBeLessThan(0.1)
  })
})
