import { describe, expect, it } from 'vitest'
import { fitClosedRing } from './fitCurves'
import type { Pt, Seg } from './geom'
import { pointAt } from './segmentMath'

function circle(radius: number, count: number): Pt[] {
  const points: Pt[] = []
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2
    points.push({ x: radius * Math.cos(angle), y: radius * Math.sin(angle) })
  }
  return points
}

function farthestFromCircle(segs: Seg[], radius: number) {
  let worst = 0
  for (const segment of segs) {
    for (let step = 0; step <= 20; step++) {
      const point = pointAt(segment, step / 20)
      worst = Math.max(worst, Math.abs(Math.hypot(point.x, point.y) - radius))
    }
  }
  return worst
}

describe('fitClosedRing', () => {
  it('fits a finely flattened circle with a few curves, within the tolerance', () => {
    const segs = fitClosedRing(circle(50, 400), 0.25)
    expect(segs.length).toBeLessThanOrEqual(8)
    expect(segs.every((segment) => segment.c1 && segment.c2)).toBe(true)
    expect(farthestFromCircle(segs, 50)).toBeLessThan(0.3)
  })

  it('keeps a square as four straight edges with sharp corners', () => {
    const square = [
      { x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 },
    ]
    const segs = fitClosedRing(square, 0.25)
    expect(segs).toHaveLength(4)
    expect(segs.every((segment) => !segment.c1)).toBe(true)
  })

  it('a stadium (straight sides, round ends) keeps straight sides as lines and ends as curves', () => {
    const points: Pt[] = []
    for (let i = 0; i <= 100; i++) {
      const angle = -Math.PI / 2 + (i / 100) * Math.PI
      points.push({ x: 100 + 10 * Math.cos(angle), y: 10 * Math.sin(angle) })
    }
    for (let i = 0; i <= 100; i++) {
      const angle = Math.PI / 2 + (i / 100) * Math.PI
      points.push({ x: 10 * Math.cos(angle), y: 10 * Math.sin(angle) })
    }
    const segs = fitClosedRing(points, 0.25)
    const straight = segs.filter((segment) => !segment.c1)
    expect(straight).toHaveLength(2)
    expect(segs.length).toBeLessThanOrEqual(8)
  })
})
