/**
 * Applies an SVG dash pattern to polylines: each "on" length becomes its own
 * open polyline. Like SVG, the pattern restarts on every subpath and a closed
 * subpath is walked including its closing edge.
 */
import type { Pt } from './geom'
import type { Polyline } from './flatten'

const MAX_DASHES = 20000

type DashCursor = {
  index: number
  remaining: number
}

function startCursor(dashes: number[], dashOffset: number): DashCursor {
  const total = dashes.reduce((sum, length) => sum + length, 0)
  let offset = ((dashOffset % total) + total) % total
  let index = 0
  while (offset >= dashes[index]) {
    offset -= dashes[index]
    index = (index + 1) % dashes.length
  }
  return { index, remaining: dashes[index] - offset }
}

function lerp(a: Pt, b: Pt, t: number): Pt {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

function dashPolyline(polyline: Polyline, dashes: number[], dashOffset: number, out: Polyline[]) {
  const points = polyline.closed ? [...polyline.points, polyline.points[0]] : polyline.points
  const cursor = startCursor(dashes, dashOffset)
  let isOn = cursor.index % 2 === 0
  let current: Pt[] = isOn ? [points[0]] : []

  for (let i = 1; i < points.length; i++) {
    const segmentStart = points[i - 1]
    const segmentEnd = points[i]
    const segmentLength = Math.hypot(segmentEnd.x - segmentStart.x, segmentEnd.y - segmentStart.y)
    let travelled = 0

    while (segmentLength - travelled > cursor.remaining) {
      travelled += cursor.remaining
      const splitPoint = lerp(segmentStart, segmentEnd, travelled / segmentLength)
      if (isOn) {
        current.push(splitPoint)
        out.push({ points: current, closed: false })
        if (out.length > MAX_DASHES) return
        current = []
      } else {
        current = [splitPoint]
      }
      isOn = !isOn
      cursor.index = (cursor.index + 1) % dashes.length
      cursor.remaining = dashes[cursor.index]
    }

    cursor.remaining -= segmentLength - travelled
    if (isOn) current.push(segmentEnd)
  }

  if (isOn && current.length > 1) out.push({ points: current, closed: false })
}

export function applyDashes(polylines: Polyline[], dashes: number[], dashOffset: number): Polyline[] {
  if (!dashes.length) return polylines
  const dashed: Polyline[] = []
  for (const polyline of polylines) {
    if (polyline.points.length < 2) continue
    dashPolyline(polyline, dashes, dashOffset, dashed)
  }
  return dashed
}
