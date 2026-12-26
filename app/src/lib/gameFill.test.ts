// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { buildLevelXml, DEFAULT_OPTIONS } from './levelxml'
import { extractSvg } from './svgExtract'
import { gameFillTesters } from './gameFill.testutil'

const opts = { ...DEFAULT_OPTIONS }
const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`
const filled = (body: string) => {
  const { items } = extractSvg(svg(body), { computedStyles: false })
  const result = buildLevelXml(items, opts)
  const testers = gameFillTesters(result.xml)
  // Stage = svg user units + offset (no scale)
  const t = result.stageTransform
  return (x: number, y: number) => testers.some((test) => test(x * t.scale + t.x, y * t.scale + t.y))
}

describe('game fill (pixi earcut): holes stay empty in game', () => {
  it('square with a same-direction square hole, evenodd', () => {
    const isFilled = filled('<path fill-rule="evenodd" d="M0 0 H100 V100 H0 Z M30 30 H70 V70 H30 Z"/>')
    // Points off the triangle edges (a point on an edge counts as outside).
    expect(isFilled(11, 47)).toBe(true)
    expect(isFilled(52, 47)).toBe(false)
  })

  it('donut from arcs, evenodd', () => {
    const isFilled = filled('<path fill-rule="evenodd" d="M40 170 a38 38 0 1 0 76 0 a38 38 0 1 0 -76 0 Z M62 170 a16 16 0 1 0 32 0 a16 16 0 1 0 -32 0 Z"/>')
    expect(isFilled(46, 167)).toBe(true)
    for (const [dx, dy] of [[3, 5], [-4, 2], [6, -7], [-2, -3]]) expect(isFilled(78 + dx, 170 + dy)).toBe(false)
  })
})
