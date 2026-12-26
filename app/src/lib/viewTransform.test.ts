import { describe, expect, it } from 'vitest'
import { visibleRect } from './viewTransform'

describe('visibleRect', () => {
  const bounds = { minX: 0, minY: 0, maxX: 100, maxY: 50 }

  it('maps stage bounds to screen pixels', () => {
    const rect = visibleRect(bounds, { scale: 2, x: 10, y: 20 }, 1000, 1000)
    expect(rect).toEqual({ left: 10, top: 20, right: 210, bottom: 120 })
  })

  it('cuts the rect to the viewer when zoomed past its edges', () => {
    const rect = visibleRect(bounds, { scale: 10, x: -100, y: -50 }, 400, 300)
    expect(rect).toEqual({ left: 0, top: 0, right: 400, bottom: 300 })
  })
})
