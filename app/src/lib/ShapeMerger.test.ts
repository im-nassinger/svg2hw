import { describe, expect, it } from 'vitest'
import { cyclicVertices } from './hwVertex'
import type { HwShape } from './levelxml'
import { parsePath } from './pathParser'
import { ShapeMerger } from './ShapeMerger'

const RED = 0xff0000
const BLUE = 0x0000ff

function shape(d: string, fill: number, overrides: Partial<HwShape> = {}): HwShape {
  const segments = parsePath(d).subpaths[0].segs
  return { vertices: cyclicVertices(segments), fill, outline: -1, opacity: 100, closed: true, ...overrides }
}

function merge(shapes: HwShape[]) {
  const merger = new ShapeMerger(1)
  return merger.merge(shapes)
}

describe('ShapeMerger', () => {
  it('joins same-color shapes that are apart', () => {
    const merged = merge([shape('M0 0H10V10H0Z', RED), shape('M20 0H30V10H20Z', RED)])
    expect(merged).toHaveLength(1)
    expect(merged[0].vertices.length).toBeGreaterThanOrEqual(8)
  })

  it('joins shapes that only touch along an edge', () => {
    expect(merge([shape('M0 0H10V10H0Z', RED), shape('M10 0H20V10H10Z', RED)])).toHaveLength(1)
  })

  it('keeps overlapping same-color shapes apart, since even-odd would cut a hole', () => {
    expect(merge([shape('M0 0H10V10H0Z', RED), shape('M5 5H15V15H5Z', RED)])).toHaveLength(2)
  })

  it('keeps a shape above what was drawn between', () => {
    const shapes = [shape('M0 0H10V10H0Z', RED), shape('M15 0H30V10H15Z', BLUE), shape('M20 0H25V10H20Z', RED)]
    expect(merge(shapes).map((merged) => merged.fill)).toEqual([RED, BLUE, RED])
  })

  it('moves a shape down past shapes it does not touch', () => {
    const shapes = [shape('M0 0H10V10H0Z', RED), shape('M50 0H60V10H50Z', BLUE), shape('M20 0H30V10H20Z', RED)]
    expect(merge(shapes).map((merged) => merged.fill)).toEqual([RED, BLUE])
  })

  it('needs the same opacity and no outline', () => {
    expect(merge([shape('M0 0H10V10H0Z', RED), shape('M20 0H30V10H20Z', RED, { opacity: 50 })])).toHaveLength(2)
    expect(merge([shape('M0 0H10V10H0Z', RED, { outline: 0 }), shape('M20 0H30V10H20Z', RED, { outline: 0 })])).toHaveLength(2)
  })

  it('treats an outlined shape in between as reaching past its fill', () => {
    const shapes = [shape('M0 0H10V10H0Z', RED), shape('M30 0H40V10H30Z', BLUE, { outline: 0 }), shape('M20 0H29.5V10H20Z', RED)]
    expect(merge(shapes)).toHaveLength(3)
  })
})
