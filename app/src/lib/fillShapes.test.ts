import { describe, expect, it } from 'vitest'
import { fillShapes } from './fillShapes'
import type { HwVertex } from './hwVertex'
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
})
