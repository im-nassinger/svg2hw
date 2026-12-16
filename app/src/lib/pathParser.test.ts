import { describe, expect, it } from 'vitest'
import { parsePath, tokenize } from './pathParser'

const r2 = (n: number) => Math.round(n * 100) / 100

describe('tokenize', () => {
  it('splits glued numbers and signs', () => {
    const { tokens } = tokenize('M10-20.5.5L1e2,3')
    expect(tokens).toEqual([{ cmd: 'M' }, { num: 10 }, { num: -20.5 }, { num: 0.5 }, { cmd: 'L' }, { num: 100 }, { num: 3 }])
  })
  it('reads compact arc flags', () => {
    const { tokens } = tokenize('a1 1 0 0110 10')
    expect(tokens.map((t) => ('num' in t ? t.num : t.cmd))).toEqual(['a', 1, 1, 0, 0, 1, 10, 10])
  })
})

describe('parsePath subpaths', () => {
  it('keeps subpaths separate and marks closed ones', () => {
    const { subpaths, error } = parsePath('M0 0 L10 0 L10 10 Z M20 20 L30 20 L30 30')
    expect(error).toBeUndefined()
    expect(subpaths).toHaveLength(2)
    expect(subpaths[0].closed).toBe(true)
    expect(subpaths[0].segs).toHaveLength(3) // Z adds the closing line
    expect(subpaths[0].segs[2].p1).toEqual({ x: 0, y: 0 })
    expect(subpaths[1].closed).toBe(false)
    expect(subpaths[1].segs[0].p0).toEqual({ x: 20, y: 20 })
  })

  it('relative m after z is relative to the subpath start (potrace style)', () => {
    const { subpaths } = parsePath('M100 100 l10 0 l0 10 z m5 5 l1 0 l0 1 z')
    expect(subpaths[1].segs[0].p0).toEqual({ x: 105, y: 105 })
  })

  it('a drawing command after z starts a new subpath at the old start', () => {
    const { subpaths } = parsePath('M5 5 L10 5 L10 10 Z L0 0')
    expect(subpaths).toHaveLength(2)
    expect(subpaths[1].segs[0]).toEqual({ p0: { x: 5, y: 5 }, p1: { x: 0, y: 0 } })
  })

  it('implicit lineto after moveto, H/V, relative commands', () => {
    const { subpaths } = parsePath('m10 10 5 0 v5 h-5 z')
    const pts = subpaths[0].segs.map((s) => s.p1)
    expect(pts).toEqual([{ x: 15, y: 10 }, { x: 15, y: 15 }, { x: 10, y: 15 }, { x: 10, y: 10 }])
  })

  it('S reflects the previous cubic control point', () => {
    const { subpaths } = parsePath('M0 0 C0 10 10 10 10 0 S20 -10 20 0')
    expect(subpaths[0].segs[1].c1).toEqual({ x: 10, y: -10 })
  })

  it('S without a preceding curve uses the current point', () => {
    const { subpaths } = parsePath('M0 0 L5 0 S10 10 15 0')
    expect(subpaths[0].segs[1].c1).toEqual({ x: 5, y: 0 })
  })

  it('Q/T become exact cubics', () => {
    const { subpaths } = parsePath('M0 0 Q 15 30 30 0 T 60 0')
    const [a, b] = subpaths[0].segs
    expect(a.c1).toEqual({ x: 10, y: 20 })
    expect(a.c2).toEqual({ x: 20, y: 20 })
    // T reflects Q's control (15,30) around (30,0) → (45,-30)
    expect(b.c1).toEqual({ x: 40, y: -20 })
  })

  it('arcs become cubics ending exactly at the endpoint', () => {
    const { subpaths } = parsePath('M0 0 A10 10 0 0 1 20 0')
    const segs = subpaths[0].segs
    expect(segs).toHaveLength(2) // 180° → two 90° pieces
    expect(segs[1].p1).toEqual({ x: 20, y: 0 })
    // sweep=1 in y-down space goes through (10, -10)
    expect({ x: r2(segs[0].p1.x), y: r2(segs[0].p1.y) }).toEqual({ x: 10, y: -10 })
  })

  it('zero-radius arc is a line', () => {
    const { subpaths } = parsePath('M0 0 A0 5 0 0 1 10 0')
    expect(subpaths[0].segs[0]).toEqual({ p0: { x: 0, y: 0 }, p1: { x: 10, y: 0 } })
  })

  it('stops at bad data but keeps what came before', () => {
    const { subpaths, error } = parsePath('M0 0 L10 0 L10 10 Z M5 5 L oops')
    expect(error).toBeTruthy()
    expect(subpaths).toHaveLength(1)
  })
})
