// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { buildLevelXml, DEFAULT_OPTIONS } from './levelxml'
import { extractSvg } from './svgExtract'
import { gameFillTesters } from './gameFill.testutil'

const opts = { ...DEFAULT_OPTIONS }
const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`
const filled = async (body: string) => {
  const { items } = extractSvg(svg(body), { computedStyles: false })
  const result = buildLevelXml(items, opts)
  const testers = await gameFillTesters(result.xml)
  // Stage = svg user units + offset (no scale)
  const t = result.stageTransform
  return (x: number, y: number) => testers.some((test) => test(x * t.scale + t.x, y * t.scale + t.y))
}

describe('game fill (libtess, even-odd): holes stay empty in game', () => {
  it('square with a same-direction square hole, evenodd', async () => {
    const isFilled = await filled('<path fill-rule="evenodd" d="M0 0 H100 V100 H0 Z M30 30 H70 V70 H30 Z"/>')
    // Points off triangle edges (a point on an edge counts as outside).
    expect(isFilled(11, 47)).toBe(true)
    expect(isFilled(52, 47)).toBe(false)
  })

  it('donut from arcs, evenodd', async () => {
    const isFilled = await filled('<path fill-rule="evenodd" d="M40 170 a38 38 0 1 0 76 0 a38 38 0 1 0 -76 0 Z M62 170 a16 16 0 1 0 32 0 a16 16 0 1 0 -32 0 Z"/>')
    expect(isFilled(46, 167)).toBe(true)
    for (const [dx, dy] of [[3, 5], [-4, 2], [6, -7], [-2, -3]]) expect(isFilled(78 + dx, 170 + dy)).toBe(false)
  })

  it('nonzero: a same-direction inner square stays filled', async () => {
    const isFilled = await filled('<path d="M0 0 H100 V100 H0 Z M30 30 H70 V70 H30 Z"/>')
    expect(isFilled(52, 47)).toBe(true)
  })

  it('nonzero: crossing subpaths fill their union', async () => {
    const isFilled = await filled('<path d="M0 0 H10 V10 H0 Z M5 5 H15 V15 H5 Z"/>')
    expect(isFilled(7.3, 7.6)).toBe(true)
    expect(isFilled(2.2, 2.7)).toBe(true)
    expect(isFilled(12.1, 12.6)).toBe(true)
  })

  it('evenodd: the overlap of crossing subpaths is empty', async () => {
    const isFilled = await filled('<path fill-rule="evenodd" d="M0 0 H10 V10 H0 Z M5 5 H15 V15 H5 Z"/>')
    expect(isFilled(7.3, 7.6)).toBe(false)
    expect(isFilled(2.2, 2.7)).toBe(true)
  })

  it('a stroke ring is one shape with its hole empty', async () => {
    const isFilled = await filled('<rect x="0" y="0" width="100" height="100" fill="none" stroke="#000" stroke-width="10"/>')
    expect(isFilled(1.3, 50.7)).toBe(true)
    expect(isFilled(50.3, 50.7)).toBe(false)
  })
})

describe('stroke outlines are curves, not polygons', () => {
  it('a stroked circle becomes a few curve vertices', () => {
    const { items } = extractSvg(svg('<circle cx="100" cy="100" r="60" fill="none" stroke="#000" stroke-width="10"/>'), { computedStyles: false })
    const { xml } = buildLevelXml(items, opts)
    const count = Number(/ n="(\d+)"/.exec(xml)?.[1])
    // Two rings of a few curves each, plus the bridge.
    expect(count).toBeLessThan(24)
  })
})

describe('thin strokes keep their exact shape', () => {
  it('a 2px checkmark (lucide clipboard-check) is filled right up to its edge, not past it', async () => {
    const isFilled = await filled(
      '<path d="m9 14 2 2 4-4" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    )
    const normal = { x: Math.SQRT1_2, y: Math.SQRT1_2 }
    // Along the long arm, from (11,16) to (15,12), on both sides of it.
    for (const t of [0.2, 0.5, 0.8]) {
      const center = { x: 11 + 4 * t, y: 16 - 4 * t }
      for (const side of [1, -1]) {
        const inside = { x: center.x + normal.x * 0.93 * side, y: center.y + normal.y * 0.93 * side }
        const outside = { x: center.x + normal.x * 1.07 * side, y: center.y + normal.y * 1.07 * side }
        expect(isFilled(inside.x, inside.y)).toBe(true)
        expect(isFilled(outside.x, outside.y)).toBe(false)
      }
    }
    // The round cap at (15,12).
    expect(isFilled(15 + 0.66, 12 - 0.66)).toBe(true)
    expect(isFilled(15 + 0.76, 12 - 0.76)).toBe(false)
  })
})
