import { describe, expect, it } from 'vitest'
import { followTransform, visibleRect } from './viewTransform'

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

describe('followTransform', () => {
  it('moves a stage point from where the old view drew it to where the new view draws it', () => {
    const rendered = { scale: 2, x: 10, y: 20 }
    const current = { scale: 3, x: -5, y: 40 }
    const css = followTransform(rendered, current)
    const [offsetX, offsetY, scale] = css.match(/-?[\d.]+/g)!.map(Number)

    const stagePoint = { x: 7, y: 11 }
    const oldScreenX = stagePoint.x * rendered.scale + rendered.x
    const oldScreenY = stagePoint.y * rendered.scale + rendered.y
    expect(oldScreenX * scale + offsetX).toBeCloseTo(stagePoint.x * current.scale + current.x)
    expect(oldScreenY * scale + offsetY).toBeCloseTo(stagePoint.y * current.scale + current.y)
  })

  it('is the identity when the view has not moved', () => {
    const view = { scale: 1.5, x: 3, y: 4 }
    expect(followTransform(view, view)).toBe('translate(0px, 0px) scale(1)')
  })
})
