/**
 * Cuts a closed loop of segments (lines and cubic Beziers) to a band between
 * two parallel lines, exactly: curves are split where they cross a line, and
 * the parts outside are replaced by straight runs along the line.
 *
 * This works on the even-odd loops the converter already makes (rings joined
 * by zero-width bridges): replacing an outside run by the line between its
 * ends doesn't change the winding of any point inside the band, so the loop
 * still fills exactly the band's part of the shape. Where the outline leaves
 * and re-enters several times, the runs along the line overlap in pairs,
 * which even-odd ignores like any other bridge.
 */
import { apply, invert, near, type Matrix, type Pt, type Seg, type Subpath } from './geom'
import { pointAt, solve, splitAt } from './segmentMath'

const NEAR = 1e-9
const ROOT_MARGIN = 1e-9

function transformSegment(segment: Seg, matrix: Matrix): Seg {
  const p0 = apply(matrix, segment.p0)
  const p1 = apply(matrix, segment.p1)
  if (!segment.c1 || !segment.c2) return { p0, p1 }
  return { p0, p1, c1: apply(matrix, segment.c1), c2: apply(matrix, segment.c2) }
}

function onLine(point: Pt, lineX: number): Pt {
  return { x: lineX, y: point.y }
}

/** Splits a segment where it crosses x = lineX; the cut points sit exactly on the line. */
function splitAtLine(segment: Seg, lineX: number): Seg[] {
  const roots = solve(segment, 'x', lineX).filter((t) => t > ROOT_MARGIN && t < 1 - ROOT_MARGIN)
  roots.sort((a, b) => a - b)
  const pieces: Seg[] = []
  let rest = segment
  let consumed = 0
  for (const root of roots) {
    const local = (root - consumed) / (1 - consumed)
    const [before, after] = splitAt(rest, local)
    const cut = onLine(before.p1, lineX)
    pieces.push({ ...before, p1: cut })
    rest = { ...after, p0: cut }
    consumed = root
  }
  pieces.push(rest)
  return pieces
}

function isInside(piece: Seg, lineX: number) {
  const middle = pointAt(piece, 0.5)
  return middle.x >= lineX - NEAR
}

/** The part of the loop where x >= lineX. */
function keepRightOf(loop: Seg[], lineX: number): Seg[] {
  const pieces = loop.flatMap((segment) => splitAtLine(segment, lineX))
  const inside = pieces.filter((piece) => isInside(piece, lineX))
  if (!inside.length) return []
  if (inside.length === pieces.length) return loop

  const result: Seg[] = []
  for (let index = 0; index < inside.length; index++) {
    const piece = inside[index]
    const previous = result[result.length - 1]
    if (previous && !near(previous.p1, piece.p0, NEAR)) result.push({ p0: previous.p1, p1: piece.p0 })
    result.push(piece)
  }
  const last = result[result.length - 1]
  const first = result[0]
  if (!near(last.p1, first.p0, NEAR)) result.push({ p0: last.p1, p1: first.p0 })
  return result
}

function transformLoop(loop: Seg[], matrix: Matrix) {
  return loop.map((segment) => transformSegment(segment, matrix))
}

const MIRROR_X: Matrix = [-1, 0, 0, 1, 0, 0]

/**
 * The part of `loop` whose x in `frame` coordinates is in [low, high]
 * (either may be infinite). `frame` maps absolute coordinates to a frame
 * where the band's lines are vertical.
 */
export function clipLoopToBand(loop: Seg[], frame: Matrix, low: number, high: number): Seg[] {
  const back = invert(frame)
  if (!back) return []
  let clipped = transformLoop(loop, frame)
  if (Number.isFinite(low)) clipped = keepRightOf(clipped, low)
  if (Number.isFinite(high) && clipped.length) {
    const mirrored = transformLoop(clipped, MIRROR_X)
    const kept = keepRightOf(mirrored, -high)
    clipped = transformLoop(kept, MIRROR_X)
  }
  return transformLoop(clipped, back)
}

/**
 * The corners of a convex polygon drawn by these subpaths, ordered so the
 * signed area is positive, or null when the subpaths are anything else:
 * curves, several subpaths, a dent or a crossing.
 */
export function convexPolygonOf(subpaths: Subpath[]): Pt[] | null {
  if (subpaths.length !== 1) return null
  const segments = subpaths[0].segs
  if (segments.some((segment) => segment.c1 || segment.c2)) return null

  const corners: Pt[] = []
  for (const segment of segments) {
    const previous = corners[corners.length - 1]
    if (!previous || !near(previous, segment.p0, NEAR)) corners.push(segment.p0)
  }
  while (corners.length > 1 && near(corners[0], corners[corners.length - 1], NEAR)) corners.pop()
  const withoutStraight = dropStraightCorners(corners)
  if (withoutStraight.length < 3) return null

  let turnSign = 0
  let doubledArea = 0
  let totalTurn = 0
  for (let index = 0; index < withoutStraight.length; index++) {
    const previous = withoutStraight[(index + withoutStraight.length - 1) % withoutStraight.length]
    const corner = withoutStraight[index]
    const next = withoutStraight[(index + 1) % withoutStraight.length]
    const turn = cross(previous, corner, next)
    const sign = Math.sign(turn)
    if (turnSign !== 0 && sign !== turnSign) return null
    turnSign = sign
    doubledArea += corner.x * next.y - next.x * corner.y
    totalTurn += turnAngle(previous, corner, next)
  }
  // A star turns the same way at every corner too, but twice around.
  const turnsOnce = Math.abs(Math.abs(totalTurn) - 2 * Math.PI) < 1e-6
  if (!turnsOnce) return null
  if (doubledArea < 0) withoutStraight.reverse()
  return withoutStraight
}

function cross(previous: Pt, corner: Pt, next: Pt) {
  const inX = corner.x - previous.x
  const inY = corner.y - previous.y
  const outX = next.x - corner.x
  const outY = next.y - corner.y
  return inX * outY - inY * outX
}

function turnAngle(previous: Pt, corner: Pt, next: Pt) {
  const incoming = Math.atan2(corner.y - previous.y, corner.x - previous.x)
  const outgoing = Math.atan2(next.y - corner.y, next.x - corner.x)
  let turn = outgoing - incoming
  if (turn > Math.PI) turn -= 2 * Math.PI
  if (turn < -Math.PI) turn += 2 * Math.PI
  return turn
}

function dropStraightCorners(corners: Pt[]) {
  const kept: Pt[] = []
  for (let index = 0; index < corners.length; index++) {
    const previous = corners[(index + corners.length - 1) % corners.length]
    const next = corners[(index + 1) % corners.length]
    const corner = corners[index]
    const span = Math.hypot(next.x - previous.x, next.y - previous.y)
    const offLine = Math.abs(cross(previous, corner, next)) / Math.max(span, NEAR)
    if (offLine > NEAR * Math.max(1, span)) kept.push(corner)
  }
  return kept
}

/**
 * The part of `loop` inside a convex polygon (as convexPolygonOf gives it),
 * cut exactly: one straight cut per polygon edge, curves kept.
 */
export function clipLoopToConvexPolygon(loop: Seg[], polygon: Pt[]): Seg[] {
  let clipped = loop
  for (let index = 0; index < polygon.length && clipped.length; index++) {
    const from = polygon[index]
    const to = polygon[(index + 1) % polygon.length]
    const edgeLength = Math.hypot(to.x - from.x, to.y - from.y)
    const alongX = (to.x - from.x) / edgeLength
    const alongY = (to.y - from.y) / edgeLength
    // Positive area means the inside is to the left of each edge: x' is the distance into it.
    const inwardX = -alongY
    const inwardY = alongX
    const frame: Matrix = [inwardX, alongX, inwardY, alongY, -(inwardX * from.x + inwardY * from.y), -(alongX * from.x + alongY * from.y)]
    clipped = clipLoopToBand(clipped, frame, 0, Infinity)
  }
  return clipped
}
