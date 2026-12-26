/**
 * Reads LevelXML art the way the game's loader does (happy-wheels-ts,
 * editor/SaverLoader.ts, ArtShape.ts, EdgeShape.ts, RefGroup.ts), so the
 * preview shows what the game would load, not what the converter meant:
 *  - vertices split on "_" (on "." before version 1.84); missing handles are 0
 *  - art with an id seen before reuses that first shape's vertices
 *  - fewer than 2 vertices: the shape is replaced by a dummy (not drawn)
 *  - f="t" closes and fills the loop; anything else is an open line
 *  - p2/p3 set the scale against the vertex extent measured from (0,0),
 *    clamped to 0.1x..10x; p4 is the angle in degrees
 *  - groups: position (x, y), angle r, children shifted by (ox, oy)
 */

export type ArtVertex = {
  x: number
  y: number
  /** Handles are offsets from their vertex. */
  inX: number
  inY: number
  outX: number
  outY: number
}

/** Local -> stage: rotate and scale around (x, y). */
export type ArtPlacement = {
  x: number
  y: number
  scaleX: number
  scaleY: number
  rotationDegrees: number
}

export type GroupPlacement = {
  x: number
  y: number
  offsetX: number
  offsetY: number
  rotationDegrees: number
  opacity: number
}

export type LevelArt = {
  id: number
  vertices: ArtVertex[]
  closed: boolean
  /** -1 = none */
  fill: number
  /** -1 = none; an open line with no outline color is drawn black */
  outline: number
  /** 0..1 */
  opacity: number
  placement: ArtPlacement
  group: GroupPlacement | null
}

export type LevelModel = {
  arts: LevelArt[]
  /** Things that change how the level loads; the converter should never cause these. */
  problems: string[]
}

const MIN_ART_SCALE = 0.1
const MAX_ART_SCALE = 10

type IdCache = Map<number, string[]>

function numberAttribute(element: Element, name: string, fallback: number) {
  const value = parseFloat(element.getAttribute(name) ?? '')
  if (Number.isFinite(value)) return value
  return fallback
}

function clampScale(scale: number) {
  return Math.min(MAX_ART_SCALE, Math.max(MIN_ART_SCALE, scale))
}

function parseVertex(text: string, separator: string): ArtVertex {
  const parts = text.split(separator)
  const value = (index: number) => {
    const part = parts[index]
    if (!part) return 0
    return parseFloat(part)
  }
  return { x: value(0), y: value(1), inX: value(2), inY: value(3), outX: value(4), outY: value(5) }
}

function readVertexStrings(vertexTag: Element, problems: string[]): string[] | null {
  const count = parseInt(vertexTag.getAttribute('n') ?? '0', 10)
  const strings: string[] = []
  for (let index = 0; index < count; index++) {
    const text = vertexTag.getAttribute('v' + index)
    if (text === null) {
      problems.push(`Art id ${vertexTag.getAttribute('id')} has n="${count}" but no v${index}: the game fails to load the level`)
      return null
    }
    strings.push(text)
  }
  return strings
}

/** Same as EdgeShape.setDefaultDimensions: the extent always includes the origin. */
function defaultSize(vertices: ArtVertex[]) {
  let left = 0
  let top = 0
  let right = 0
  let bottom = 0
  for (const vertex of vertices) {
    left = Math.min(left, vertex.x)
    right = Math.max(right, vertex.x)
    top = Math.min(top, vertex.y)
    bottom = Math.max(bottom, vertex.y)
  }
  return { width: right - left, height: bottom - top }
}

function scaleFor(requested: number, defaultLength: number) {
  if (requested === 0 || Number.isNaN(requested)) return 1
  if (defaultLength <= 0) return 1
  return clampScale(requested / defaultLength)
}

function parseArt(shapeTag: Element, group: GroupPlacement | null, version: number, cache: IdCache, problems: string[]): LevelArt | null {
  const vertexTag = shapeTag.getElementsByTagName('v')[0]
  if (!vertexTag) return null
  const id = parseInt(vertexTag.getAttribute('id') ?? '', 10)

  let strings = cache.get(id)
  if (!strings) {
    const read = readVertexStrings(vertexTag, problems)
    if (!read) return null
    strings = read
    cache.set(id, strings)
  } else if (vertexTag.getAttribute('n') !== String(strings.length) || vertexTag.getAttribute('v0') !== strings[0]) {
    problems.push(`Art id ${id} is used twice, so the second shape loads the first one's vertices`)
  }

  const separator = version < 1.84 ? '.' : '_'
  const vertices = strings.map((text) => parseVertex(text, separator))
  if (vertices.length < 2) return null
  const hasBadNumber = vertices.some((v) => [v.x, v.y, v.inX, v.inY, v.outX, v.outY].some(Number.isNaN))
  if (hasBadNumber) problems.push(`Art id ${id} has a vertex that is not a number (NaN in game)`)

  const size = defaultSize(vertices)
  const requestedWidth = numberAttribute(shapeTag, 'p2', 0)
  const requestedHeight = numberAttribute(shapeTag, 'p3', 0)
  const opacityPercent = Math.min(100, Math.max(0, numberAttribute(shapeTag, 'p10', 100)))

  return {
    id,
    vertices,
    closed: vertexTag.getAttribute('f') === 't',
    fill: numberAttribute(shapeTag, 'p8', -1),
    outline: numberAttribute(shapeTag, 'p9', -1),
    opacity: opacityPercent / 100,
    placement: {
      x: numberAttribute(shapeTag, 'p0', 0),
      y: numberAttribute(shapeTag, 'p1', 0),
      scaleX: scaleFor(requestedWidth, size.width),
      scaleY: scaleFor(requestedHeight, size.height),
      rotationDegrees: numberAttribute(shapeTag, 'p4', 0),
    },
    group,
  }
}

function parseGroup(groupTag: Element): GroupPlacement {
  return {
    x: numberAttribute(groupTag, 'x', 0),
    y: numberAttribute(groupTag, 'y', 0),
    offsetX: numberAttribute(groupTag, 'ox', 0),
    offsetY: numberAttribute(groupTag, 'oy', 0),
    rotationDegrees: numberAttribute(groupTag, 'r', 0),
    opacity: Math.min(100, Math.max(0, numberAttribute(groupTag, 'o', 100))) / 100,
  }
}

function directChildren(parent: Element | undefined, tagName: string) {
  if (!parent) return []
  return Array.from(parent.children).filter((child) => child.tagName === tagName)
}

function isArt(shapeTag: Element) {
  return shapeTag.getAttribute('t') === '4'
}

export function parseLevel(xml: string): LevelModel {
  const doc = new DOMParser().parseFromString(xml, 'text/xml')
  if (doc.getElementsByTagName('parsererror').length) {
    return { arts: [], problems: ['The XML does not parse'] }
  }
  const root = doc.documentElement
  const info = directChildren(root, 'info')[0]
  const version = info ? numberAttribute(info, 'v', 1.87) : 1.87
  const cache: IdCache = new Map()
  const problems: string[] = []
  const arts: LevelArt[] = []

  // The loader reads loose shapes first, then groups, so groups draw on top.
  const shapesTag = directChildren(root, 'shapes')[0]
  for (const shapeTag of directChildren(shapesTag, 'sh')) {
    if (!isArt(shapeTag)) continue
    const art = parseArt(shapeTag, null, version, cache, problems)
    if (art) arts.push(art)
  }

  const groupsTag = directChildren(root, 'groups')[0]
  for (const groupTag of directChildren(groupsTag, 'g')) {
    const group = parseGroup(groupTag)
    for (const shapeTag of directChildren(groupTag, 'sh')) {
      if (!isArt(shapeTag)) continue
      const art = parseArt(shapeTag, group, version, cache, problems)
      if (art) arts.push(art)
    }
  }

  return { arts, problems }
}
