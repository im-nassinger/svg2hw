/**
 * Test helper: which points does the game fill for an art shape? Triangulates
 * the shape the way pixi.js 6.5.10 (the game's version) does, so tests can
 * check holes and fills without a GPU.
 */
import earcut from 'earcut'
import { graphicsUtils } from 'pixi.js'
import { parseLevel, type LevelArt } from './levelModel'

type Triangle = [number, number, number, number, number, number]

/**
 * Graphics.moveTo / lineTo / bezierCurveTo / endFill and buildPoly.triangulate,
 * replayed without a Graphics object (which needs a real canvas): same
 * duplicate-point rule, same adaptive Bezier flattening, same orientation fix,
 * same earcut.
 */
function trianglesOf(art: LevelArt): Triangle[] {
  const vertices = art.vertices
  const points: number[] = [vertices[0].x, vertices[0].y]
  const count = vertices.length
  for (let index = 1; index <= count; index++) {
    const from = vertices[index - 1]
    const to = vertices[index % count]
    const straight = from.outX === 0 && from.outY === 0 && to.inX === 0 && to.inY === 0
    if (straight) {
      const lastX = points[points.length - 2]
      const lastY = points[points.length - 1]
      if (lastX !== to.x || lastY !== to.y) points.push(to.x, to.y)
      continue
    }
    graphicsUtils.BezierUtils.curveTo(from.x + from.outX, from.y + from.outY, to.x + to.inX, to.y + to.inY, to.x, to.y, points)
  }
  if (points.length < 6) return []
  fixOrientation(points)

  const indices = earcut(points, undefined, 2)
  const triangles: Triangle[] = []
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 2
    const b = indices[i + 1] * 2
    const c = indices[i + 2] * 2
    triangles.push([points[a], points[a + 1], points[b], points[b + 1], points[c], points[c + 1]])
  }
  return triangles
}

/** Pixi's fixOrientation(points, false), which reverses the point order of a ring with positive area. */
function fixOrientation(points: number[]) {
  const m = points.length
  let area = 0
  let x1 = points[m - 2]
  let y1 = points[m - 1]
  for (let i = 0; i < m; i += 2) {
    const x2 = points[i]
    const y2 = points[i + 1]
    area += (x2 - x1) * (y2 + y1)
    x1 = x2
    y1 = y2
  }
  if (area <= 0) return
  const n = m / 2
  for (let i = n + (n % 2); i < m; i += 2) {
    const i1 = m - i - 2
    const i2 = m - i - 1
    const i3 = i
    const i4 = i + 1
    const swapX = [points[i3], points[i1]]
    points[i1] = swapX[0]
    points[i3] = swapX[1]
    const swapY = [points[i4], points[i2]]
    points[i2] = swapY[0]
    points[i4] = swapY[1]
  }
}

function insideTriangle(x: number, y: number, t: Triangle) {
  const side = (ax: number, ay: number, bx: number, by: number) => (bx - ax) * (y - ay) - (by - ay) * (x - ax)
  const s1 = side(t[0], t[1], t[2], t[3])
  const s2 = side(t[2], t[3], t[4], t[5])
  const s3 = side(t[4], t[5], t[0], t[1])
  const allPositive = s1 > 0 && s2 > 0 && s3 > 0
  const allNegative = s1 < 0 && s2 < 0 && s3 < 0
  return allPositive || allNegative
}

/** For each art shape in the XML: a function telling whether a stage point is filled. */
export function gameFillTesters(xml: string) {
  return parseLevel(xml).arts.map((art) => {
    const triangles = trianglesOf(art)
    const group = art.group
    return (stageX: number, stageY: number) => {
      // Stage -> art local (no rotation in converter output; scale and group offset only).
      let x = stageX
      let y = stageY
      if (group) {
        x -= group.x + group.offsetX
        y -= group.y + group.offsetY
      }
      x = (x - art.placement.x) / art.placement.scaleX
      y = (y - art.placement.y) / art.placement.scaleY
      return triangles.some((triangle) => insideTriangle(x, y, triangle))
    }
  })
}
