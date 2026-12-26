/**
 * Same-color filled shapes -> fewer shapes that draw the same picture.
 *
 * A shape can join an earlier group of its color, drawn where that group is,
 * when moving it down there changes nothing on screen: it must not overlap
 * the group's shapes (the game fills even-odd, so an overlap would become a
 * hole) nor any shape drawn between the group and itself (it would end up
 * under them). Rings are joined by zero-width bridges (bridgeHoles.ts), which
 * even-odd ignores, so only shapes without an outline (p9) are merged:
 * an outline would draw the bridges.
 *
 * Overlap is measured as the area two flattened outlines share. Flattening
 * the same curve twice gives the same points, so shapes that only touch
 * along a shared edge share no area and can merge.
 */
import { Clipper, FillRule as ClipperFillRule, type Paths64, type Rect64 } from '@countertype/clipper2-ts'
import { joinRings } from './bridgeHoles'
import { toClipperPath } from './clipperPolygons'
import { flattenSubpath } from './flatten'
import { cyclicVertices, segmentsOfLoop } from './hwVertex'
import type { HwShape } from './levelxml'

/** Flattening tolerance, in output pixels. */
const FLATTEN_TOLERANCE = 0.02
/** Shared area below this, in square output pixels, is too small to see and doesn't count as overlap. */
const VISIBLE_OVERLAP = 0.25
const UNITS_PER_TOLERANCE = 16
/** How many groups back a shape may move; bounds the work on drawings with thousands of shapes. */
const MAX_GROUPS_BACK = 400
/** The game's outline is 1px wide, so it reaches half a pixel past the shape; a pixel of margin covers it. */
const OUTLINE_MARGIN = 1

type Box = { minX: number; minY: number; maxX: number; maxY: number }

type Entry = {
  shape: HwShape
  box: Box
  mergeKey: string | null
  outline: Paths64 | null
}

type Group = {
  mergeKey: string | null
  members: Entry[]
}

function boxOf(shape: HwShape): Box {
  const box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  const include = (x: number, y: number) => {
    box.minX = Math.min(box.minX, x)
    box.minY = Math.min(box.minY, y)
    box.maxX = Math.max(box.maxX, x)
    box.maxY = Math.max(box.maxY, y)
  }
  // A curve stays inside the hull of its anchors and handles.
  for (const vertex of shape.vertices) {
    include(vertex.p.x, vertex.p.y)
    include(vertex.p.x + vertex.hin.x, vertex.p.y + vertex.hin.y)
    include(vertex.p.x + vertex.hout.x, vertex.p.y + vertex.hout.y)
  }
  return box
}

function boxesMeet(a: Box, b: Box, margin: number) {
  return a.minX - margin < b.maxX && b.minX - margin < a.maxX && a.minY - margin < b.maxY && b.minY - margin < a.maxY
}

/** Open lines and outlined shapes draw past their fill, so only their box can tell where they reach. */
function drawsOutline(shape: HwShape) {
  return !shape.closed || shape.outline !== -1
}

function mergeKeyOf(shape: HwShape) {
  const mergeable = shape.closed && shape.outline === -1 && shape.fill !== -1
  if (!mergeable) return null
  return `${shape.fill}/${shape.opacity}`
}

export class ShapeMerger {
  private readonly tolerance: number
  private readonly unitsPerUnit: number
  private readonly visibleArea: number
  private readonly outlineMargin: number

  /** `unitsPerPixel`: shape units per output pixel (1 / scale). */
  constructor(unitsPerPixel: number) {
    this.tolerance = FLATTEN_TOLERANCE * unitsPerPixel
    this.unitsPerUnit = UNITS_PER_TOLERANCE / this.tolerance
    const visibleInUnits = VISIBLE_OVERLAP * unitsPerPixel * unitsPerPixel
    this.visibleArea = visibleInUnits * this.unitsPerUnit * this.unitsPerUnit
    this.outlineMargin = OUTLINE_MARGIN * unitsPerPixel
  }

  merge(shapes: HwShape[]): HwShape[] {
    const groups: Group[] = []
    const latestGroupOfKey = new Map<string, number>()
    for (const shape of shapes) {
      const entry: Entry = { shape, box: boxOf(shape), mergeKey: mergeKeyOf(shape), outline: null }
      const target = this.groupToJoin(groups, entry, latestGroupOfKey)
      if (target) {
        target.members.push(entry)
        continue
      }
      groups.push({ mergeKey: entry.mergeKey, members: [entry] })
      if (entry.mergeKey !== null) latestGroupOfKey.set(entry.mergeKey, groups.length - 1)
    }
    return groups.map((group) => this.groupShape(group))
  }

  /** The scan stops at the latest group of the same color at the latest, so without one there is nothing to test. */
  private groupToJoin(groups: Group[], entry: Entry, latestGroupOfKey: Map<string, number>): Group | null {
    if (entry.mergeKey === null) return null
    const latest = latestGroupOfKey.get(entry.mergeKey)
    const oldest = Math.max(0, groups.length - MAX_GROUPS_BACK)
    if (latest === undefined || latest < oldest) return null
    for (let index = groups.length - 1; index >= latest; index--) {
      const group = groups[index]
      const blocked = group.members.some((member) => this.overlaps(member, entry))
      if (blocked) return null
      if (group.mergeKey === entry.mergeKey) return group
    }
    return null
  }

  private overlaps(a: Entry, b: Entry) {
    const outlined = drawsOutline(a.shape) || drawsOutline(b.shape)
    if (outlined) return boxesMeet(a.box, b.box, this.outlineMargin)
    if (!boxesMeet(a.box, b.box, 0)) return false
    // Whatever the two share lies in both boxes, so only that part of each outline goes to the full intersection.
    const sharedBox = this.sharedRect(a.box, b.box)
    const nearA = Clipper.rectClip(sharedBox, this.outlineOf(a))
    if (!nearA.length) return false
    const nearB = Clipper.rectClip(sharedBox, this.outlineOf(b))
    if (!nearB.length) return false
    const shared = Clipper.intersect(nearA, nearB, ClipperFillRule.EvenOdd)
    const sharedArea = Math.abs(Clipper.areaPaths(shared))
    return sharedArea > this.visibleArea
  }

  private sharedRect(a: Box, b: Box): Rect64 {
    // A unit of margin covers rounding the outline points to Clipper's integer grid.
    return {
      left: Math.floor(Math.max(a.minX, b.minX) * this.unitsPerUnit) - 1,
      top: Math.floor(Math.max(a.minY, b.minY) * this.unitsPerUnit) - 1,
      right: Math.ceil(Math.min(a.maxX, b.maxX) * this.unitsPerUnit) + 1,
      bottom: Math.ceil(Math.min(a.maxY, b.maxY) * this.unitsPerUnit) + 1,
    }
  }

  private outlineOf(entry: Entry) {
    if (entry.outline) return entry.outline
    const segments = segmentsOfLoop(entry.shape.vertices)
    const polyline = flattenSubpath({ segs: segments, closed: true }, this.tolerance)
    let outline: Paths64 = []
    if (polyline && polyline.points.length >= 3) outline = [toClipperPath(polyline.points, this.unitsPerUnit)]
    entry.outline = outline
    return outline
  }

  private groupShape(group: Group): HwShape {
    const first = group.members[0].shape
    if (group.members.length === 1) return first
    const rings = group.members.map((member) => segmentsOfLoop(member.shape.vertices))
    const joined = joinRings(rings)
    return { ...first, vertices: cyclicVertices(joined) }
  }
}
