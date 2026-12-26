/**
 * The game's polygon fill. Happy Wheels replaces Pixi's earcut with libtess2
 * (the tess2-wasm package) using the even-odd winding rule:
 * happy-wheels-ts/modules/23549.ts sets graphicsUtils.buildPoly.triangulate to
 * triangulatePolygon from modules/70726.part2.ts. Same here, so the preview
 * fills exactly like the game.
 *
 * Even-odd over the whole loop means a zero-width bridge cancels out and a
 * hole is empty whichever way it runs.
 */
import { graphicsUtils } from 'pixi.js'
import createTess2Wasm, { type ITess } from 'tess2-wasm'

type TessClass = ITess

const ODD_WINDING = 0
const POLYGONS = 0

let tessClass: TessClass | null = null
let loading: Promise<TessClass> | null = null

export function loadTessellator(): Promise<TessClass> {
  if (!loading) {
    loading = createTess2Wasm().then((module) => {
      tessClass = module.Tess
      return module.Tess
    })
  }
  return loading
}

export type Triangulation = {
  vertices: Float32Array
  /** Three vertex indices per triangle. */
  elements: Uint32Array
}

/** Triangulates contours (flat x,y lists) with the even-odd rule. Needs loadTessellator() first. */
export function tessellateEvenOdd(contours: number[][]): Triangulation | null {
  if (!tessClass) throw new Error('Call loadTessellator() first')
  const tess = new tessClass()
  try {
    tess.addContours(contours)
    const result = tess.tesselate({ windingRule: ODD_WINDING, elementType: POLYGONS, polySize: 3, vertexSize: 2 })
    if (!result) return null
    return { vertices: new Float32Array(result.vertices), elements: new Uint32Array(result.elements) }
  } finally {
    tess.dispose()
  }
}

type PolygonData = {
  points: number[]
  holes: { points: number[] }[]
}

type GeometryData = {
  points: number[]
  indices: number[]
}

/** The game's triangulatePolygon: NaN coordinates become 0, a failure draws nothing. */
function triangulatePolygon(polygon: PolygonData, geometry: GeometryData) {
  if (polygon.points.length < 6) return
  const contours = [polygon.points]
  for (const hole of polygon.holes) {
    if (hole.points.length >= 6) contours.push(hole.points)
  }
  for (const contour of contours) {
    for (let i = 0; i < contour.length; i++) {
      if (Number.isNaN(contour[i])) contour[i] = 0
    }
  }

  let result: Triangulation | null = null
  try {
    result = tessellateEvenOdd(contours)
  } catch {
    return
  }
  if (!result || !result.elements.length) return

  const vertexOffset = geometry.points.length / 2
  for (const element of result.elements) geometry.indices.push(element + vertexOffset)
  for (const value of result.vertices) geometry.points.push(value)
}

let installed = false

/** Makes every Pixi Graphics fill polygons like the game. Resolves once the WASM is loaded. */
export async function installGameTriangulation() {
  await loadTessellator()
  if (installed) return
  // Pixi's types describe the internal GraphicsData; the game passes it straight through too.
  graphicsUtils.buildPoly.triangulate = triangulatePolygon as unknown as typeof graphicsUtils.buildPoly.triangulate
  installed = true
}
