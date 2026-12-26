import { describe, expect, it } from 'vitest'
import type { Gradient } from './gradient'
import { paintedShapes, type PaintRequest } from './gradientFill'
import type { HwVertex } from './hwVertex'
import { parsePath } from './pathParser'

const square = parsePath('M0 0H100V100H0Z').subpaths

const blackToWhite = (overrides: Partial<Gradient> = {}): Gradient => ({
  geometry: { kind: 'linear', start: { x: 0, y: 0 }, end: { x: 100, y: 0 } },
  stops: [
    { offset: 0, color: { rgb: 0x000000, alpha: 1 } },
    { offset: 1, color: { rgb: 0xffffff, alpha: 1 } },
  ],
  spread: 'pad',
  transform: [1, 0, 0, 1, 0, 0],
  ...overrides,
})

const request = (overrides: Partial<PaintRequest>): PaintRequest => ({
  subpaths: square,
  fillRule: 'nonzero',
  clip: null,
  paint: blackToWhite(),
  opacity: 1,
  step: 32,
  tolerance: 0.25,
  scale: 1,
  ...overrides,
})

function boundsOf(vertices: HwVertex[]) {
  const xs = vertices.map((vertex) => vertex.p.x)
  const ys = vertices.map((vertex) => vertex.p.y)
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
}

const red = (rgb: number) => (rgb >> 16) & 255

describe('paintedShapes', () => {
  it('cuts a linear gradient into stripes across it, darkest first', () => {
    const shapes = paintedShapes(request({}))
    expect(shapes.length).toBeGreaterThan(5)
    let previousLeft = -1
    let previousRed = -1
    for (const shape of shapes) {
      const bounds = boundsOf(shape.vertices)
      expect(bounds.minX).toBeGreaterThanOrEqual(-0.01)
      expect(bounds.maxX).toBeLessThanOrEqual(100.01)
      expect(bounds.minY).toBeCloseTo(0, 1)
      expect(bounds.maxY).toBeCloseTo(100, 1)
      expect(bounds.minX).toBeGreaterThan(previousLeft)
      expect(red(shape.color.rgb)).toBeGreaterThan(previousRed)
      previousLeft = bounds.minX
      previousRed = red(shape.color.rgb)
    }
    // A stripe is a rectangle: four straight vertices.
    expect(shapes[1].vertices).toHaveLength(4)
  })

  it('makes rings for a radial gradient', () => {
    const radial = blackToWhite({ geometry: { kind: 'radial', center: { x: 50, y: 50 }, radius: 50, focal: { x: 50, y: 50 } } })
    const shapes = paintedShapes(request({ paint: radial }))
    expect(shapes.length).toBeGreaterThan(3)
    const firstBounds = boundsOf(shapes[0].vertices)
    expect(firstBounds.maxX - firstBounds.minX).toBeLessThan(30)
    expect(red(shapes[0].color.rgb)).toBeLessThan(red(shapes[shapes.length - 1].color.rgb))
  })

  it('paints one shape when the gradient is a single color over the shape', () => {
    const flat = blackToWhite({ geometry: { kind: 'linear', start: { x: 200, y: 0 }, end: { x: 300, y: 0 } } })
    const shapes = paintedShapes(request({ paint: flat }))
    expect(shapes).toHaveLength(1)
    expect(shapes[0].color.rgb).toBe(0x000000)
  })

  it('bands a linear gradient that is also clipped by a mask', () => {
    const clip = { subpaths: parsePath('M0 0H100V50H0Z').subpaths, fillRule: 'nonzero' as const }
    const shapes = paintedShapes(request({ clip }))
    expect(shapes.length).toBeGreaterThan(5)
    for (const shape of shapes) expect(boundsOf(shape.vertices).maxY).toBeLessThanOrEqual(50.01)
  })

  it('cuts a solid fill to its clip', () => {
    const clip = { subpaths: parsePath('M50 50H150V150H50Z').subpaths, fillRule: 'nonzero' as const }
    const shapes = paintedShapes(request({ paint: { rgb: 0xff0000, alpha: 1 }, clip }))
    expect(shapes).toHaveLength(1)
    const bounds = boundsOf(shapes[0].vertices)
    expect(bounds.minX).toBeCloseTo(50, 1)
    expect(bounds.maxX).toBeCloseTo(100, 1)
  })
})
