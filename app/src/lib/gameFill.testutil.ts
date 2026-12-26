/**
 * Test helper: which points does the game fill for an art shape? Flattens the
 * curves like pixi.js 6.5.10 and triangulates like the game (libtess2,
 * even-odd), so tests can check holes and fills without a GPU.
 */
import { graphicsUtils } from 'pixi.js'
import { loadTessellator, tessellateEvenOdd } from './gameTriangulation'
import { parseLevel, type LevelArt } from './levelModel'

type Triangle = [number, number, number, number, number, number]

/** Graphics.moveTo / lineTo / bezierCurveTo: same duplicate-point rule, same curve flattening. */
function pointsOf(art: LevelArt) {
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
  return points
}

function trianglesOf(art: LevelArt): Triangle[] {
  const points = pointsOf(art)
  if (points.length < 6) return []
  const result = tessellateEvenOdd([points])
  if (!result) return []
  const { vertices, elements } = result
  const triangles: Triangle[] = []
  for (let i = 0; i < elements.length; i += 3) {
    const a = elements[i] * 2
    const b = elements[i + 1] * 2
    const c = elements[i + 2] * 2
    triangles.push([vertices[a], vertices[a + 1], vertices[b], vertices[b + 1], vertices[c], vertices[c + 1]])
  }
  return triangles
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
export async function gameFillTesters(xml: string) {
  await loadTessellator()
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
