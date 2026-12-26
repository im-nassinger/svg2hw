/**
 * Dense polygon -> a few cubic Bezier segments, within a distance tolerance.
 *
 * Stroke outlines and the exact fill fallback come out of Clipper as
 * polygons (the offset of a Bezier is not a Bezier, and Clipper only works on
 * polygons). Written as they are, curves look faceted in the editor and cost
 * many vertices. This fits curves back onto them: Philip Schneider's
 * algorithm ("An Algorithm for Automatically Fitting Digitized Curves",
 * Graphics Gems, 1990), splitting at corners so joins and caps stay sharp, and
 * writing runs that are straight as plain lines.
 *
 * The input should be flattened finely (a fraction of the tolerance), so the
 * points sit on the true outline and their turning angle shows real corners.
 */
import { add, scale, sub, type Pt, type Seg } from './geom'

/** A turn sharper than this between two polygon edges is kept as a corner. */
const CORNER_ANGLE = (35 * Math.PI) / 180
const MAX_REPARAMETERIZE = 6
const PIECE_REPARAMETERIZE = 4
const BALANCE_ITERATIONS = 40
const MIN_PIECE_POINTS = 3
/** Runs longer than this keep the plain greedy fit, to stay fast on huge outlines. */
const MAX_BALANCED_POINTS = 20000
/** An edge this many times longer than both neighbours, and not tiny, is a straight line of the outline. */
const LONG_EDGE_RATIO = 3
const LONG_EDGE_TOLERANCES = 8
/** Largest gap between the points a fit is checked at, in tolerances. */
const DENSIFY_TOLERANCES = 2

const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y
const length = (a: Pt) => Math.hypot(a.x, a.y)

function normalize(a: Pt): Pt {
  const size = length(a)
  if (size === 0) return { x: 0, y: 0 }
  return { x: a.x / size, y: a.y / size }
}

function bezierPoint(p0: Pt, c1: Pt, c2: Pt, p1: Pt, t: number): Pt {
  const s = 1 - t
  const a = s * s * s
  const b = 3 * s * s * t
  const c = 3 * s * t * t
  const d = t * t * t
  return { x: a * p0.x + b * c1.x + c * c2.x + d * p1.x, y: a * p0.y + b * c1.y + c * c2.y + d * p1.y }
}

type Cubic = [Pt, Pt, Pt, Pt]

function chordParameters(points: Pt[]) {
  const parameters = [0]
  for (let i = 1; i < points.length; i++) {
    parameters.push(parameters[i - 1] + length(sub(points[i], points[i - 1])))
  }
  const total = parameters[parameters.length - 1]
  return parameters.map((value) => (total > 0 ? value / total : 0))
}

/** Least-squares handle lengths along the given end tangents. */
function generateBezier(points: Pt[], parameters: number[], startTangent: Pt, endTangent: Pt): Cubic {
  const first = points[0]
  const last = points[points.length - 1]
  let c00 = 0
  let c01 = 0
  let c11 = 0
  let x0 = 0
  let x1 = 0
  for (let i = 0; i < points.length; i++) {
    const t = parameters[i]
    const s = 1 - t
    const b1 = 3 * s * s * t
    const b2 = 3 * s * t * t
    const a1 = scale(startTangent, b1)
    const a2 = scale(endTangent, b2)
    c00 += dot(a1, a1)
    c01 += dot(a1, a2)
    c11 += dot(a2, a2)
    const onChord = bezierPoint(first, first, last, last, t)
    const residual = sub(points[i], onChord)
    x0 += dot(a1, residual)
    x1 += dot(a2, residual)
  }
  const determinant = c00 * c11 - c01 * c01
  let alphaStart = 0
  let alphaEnd = 0
  if (Math.abs(determinant) > 1e-12) {
    alphaStart = (x0 * c11 - x1 * c01) / determinant
    alphaEnd = (c00 * x1 - c01 * x0) / determinant
  }
  const chord = length(sub(last, first))
  const minimum = chord * 1e-6
  if (alphaStart < minimum || alphaEnd < minimum) {
    alphaStart = chord / 3
    alphaEnd = chord / 3
  }
  return [first, add(first, scale(startTangent, alphaStart)), add(last, scale(endTangent, alphaEnd)), last]
}

// maxError and reparameterize run for every point of every candidate fit, so
// they work on plain numbers instead of allocating a point per step. The
// arithmetic is in the same order as bezierPoint, sub and dot.
function maxError(points: Pt[], cubic: Cubic, parameters: number[]) {
  const [p0, c1, c2, p1] = cubic
  let worst = 0
  let worstIndex = Math.floor(points.length / 2)
  for (let i = 1; i < points.length - 1; i++) {
    const t = parameters[i]
    const s = 1 - t
    const a = s * s * s
    const b = 3 * s * s * t
    const c = 3 * s * t * t
    const d = t * t * t
    const curveX = a * p0.x + b * c1.x + c * c2.x + d * p1.x
    const curveY = a * p0.y + b * c1.y + c * c2.y + d * p1.y
    const distance = Math.hypot(curveX - points[i].x, curveY - points[i].y)
    if (distance > worst) {
      worst = distance
      worstIndex = i
    }
  }
  return { worst, worstIndex }
}

/** One Newton step per point towards the parameter of its closest curve point. */
function reparameterize(points: Pt[], cubic: Cubic, parameters: number[]) {
  const [p0, c1, c2, p1] = cubic
  const d0x = (c1.x - p0.x) * 3
  const d0y = (c1.y - p0.y) * 3
  const d1x = (c2.x - c1.x) * 3
  const d1y = (c2.y - c1.y) * 3
  const d2x = (p1.x - c2.x) * 3
  const d2y = (p1.y - c2.y) * 3
  const refined = new Array<number>(parameters.length)
  for (let i = 0; i < parameters.length; i++) {
    const t = parameters[i]
    const s = 1 - t
    const a = s * s * s
    const b = 3 * s * s * t
    const c = 3 * s * t * t
    const d = t * t * t
    const pointX = a * p0.x + b * c1.x + c * c2.x + d * p1.x
    const pointY = a * p0.y + b * c1.y + c * c2.y + d * p1.y
    const firstX = s * s * d0x + 2 * s * t * d1x + t * t * d2x
    const firstY = s * s * d0y + 2 * s * t * d1y + t * t * d2y
    const secondX = 2 * (s * (d1x - d0x) + t * (d2x - d1x))
    const secondY = 2 * (s * (d1y - d0y) + t * (d2y - d1y))
    const deltaX = pointX - points[i].x
    const deltaY = pointY - points[i].y
    const numerator = deltaX * firstX + deltaY * firstY
    const denominator = firstX * firstX + firstY * firstY + (deltaX * secondX + deltaY * secondY)
    if (Math.abs(denominator) < 1e-12) {
      refined[i] = t
      continue
    }
    refined[i] = Math.min(1, Math.max(0, t - numerator / denominator))
  }
  return refined
}

function fitRun(points: Pt[], startTangent: Pt, endTangent: Pt, tolerance: number, out: Cubic[]) {
  if (points.length === 2) {
    const third = length(sub(points[1], points[0])) / 3
    out.push([points[0], add(points[0], scale(startTangent, third)), add(points[1], scale(endTangent, third)), points[1]])
    return
  }

  let parameters = chordParameters(points)
  let cubic = generateBezier(points, parameters, startTangent, endTangent)
  let { worst, worstIndex } = maxError(points, cubic, parameters)
  if (worst <= tolerance) {
    out.push(cubic)
    return
  }
  if (worst <= tolerance * 4) {
    for (let attempt = 0; attempt < MAX_REPARAMETERIZE; attempt++) {
      parameters = reparameterize(points, cubic, parameters)
      cubic = generateBezier(points, parameters, startTangent, endTangent)
      const result = maxError(points, cubic, parameters)
      worst = result.worst
      worstIndex = result.worstIndex
      if (worst <= tolerance) {
        out.push(cubic)
        return
      }
    }
  }

  const split = Math.min(Math.max(worstIndex, 1), points.length - 2)
  const centerTangent = normalize(sub(points[split - 1], points[split + 1]))
  fitRun(points.slice(0, split + 1), startTangent, centerTangent, tolerance, out)
  fitRun(points.slice(split), scale(centerTangent, -1), endTangent, tolerance, out)
}

type Piece = { cubic: Cubic; error: number }

/** Largest distance from the points to the curve, each to its nearest curve point (Newton refined). */
function trueError(points: Pt[], cubic: Cubic, parameters: number[]) {
  let refined = reparameterize(points, cubic, parameters)
  refined = reparameterize(points, cubic, refined)
  return maxError(points, cubic, refined).worst
}

function handlesAt(cubic: Cubic, startTangent: Pt, endTangent: Pt, startLength: number, endLength: number): Cubic {
  return [cubic[0], add(cubic[0], scale(startTangent, startLength)), add(cubic[3], scale(endTangent, endLength)), cubic[3]]
}

/** Least-squares fit of one piece with fixed end tangents, parameters refined a few times. */
function fitPiece(points: Pt[], startTangent: Pt, endTangent: Pt): Piece & { parameters: number[] } {
  let parameters = chordParameters(points)
  if (points.length === 2) {
    const third = length(sub(points[1], points[0])) / 3
    const cubic = handlesAt([points[0], points[0], points[1], points[1]], startTangent, endTangent, third, third)
    return { cubic, error: 0, parameters }
  }
  let cubic = generateBezier(points, parameters, startTangent, endTangent)
  for (let attempt = 0; attempt < PIECE_REPARAMETERIZE; attempt++) {
    parameters = reparameterize(points, cubic, parameters)
    cubic = generateBezier(points, parameters, startTangent, endTangent)
  }
  return { cubic, error: trueError(points, cubic, parameters), parameters }
}

/**
 * Least squares spreads the error evenly over all points; the worst point
 * decides what is visible. Adjust both handle lengths to lower the worst
 * distance instead.
 */
function minimaxHandles(points: Pt[], startTangent: Pt, endTangent: Pt, piece: Piece & { parameters: number[] }): Piece {
  if (points.length <= 2) return piece
  let startLength = length(sub(piece.cubic[1], piece.cubic[0]))
  let endLength = length(sub(piece.cubic[2], piece.cubic[3]))
  let best = piece.error
  let step = Math.max(startLength, endLength, 1e-9) * 0.1
  const minimumStep = step * 1e-3
  while (step > minimumStep) {
    let improved = false
    const candidates = [
      [startLength + step, endLength], [startLength - step, endLength],
      [startLength, endLength + step], [startLength, endLength - step],
    ]
    for (const [candidateStart, candidateEnd] of candidates) {
      if (candidateStart < 0 || candidateEnd < 0) continue
      const cubic = handlesAt(piece.cubic, startTangent, endTangent, candidateStart, candidateEnd)
      const error = trueError(points, cubic, piece.parameters)
      if (error < best) {
        best = error
        startLength = candidateStart
        endLength = candidateEnd
        improved = true
      }
    }
    if (!improved) step /= 2
  }
  return { cubic: handlesAt(piece.cubic, startTangent, endTangent, startLength, endLength), error: best }
}

function tangentThrough(points: Pt[], index: number) {
  return normalize(sub(points[index + 1], points[index - 1]))
}

/** Split indices for k pieces, spread by turning and by length so curvy parts get more. */
function initialSplits(points: Pt[], pieces: number) {
  const turning = [0]
  const along = [0]
  for (let i = 1; i < points.length; i++) {
    along.push(along[i - 1] + length(sub(points[i], points[i - 1])))
    const turn = i < points.length - 1 ? turnAngle(points[i - 1], points[i], points[i + 1]) : 0
    turning.push(turning[i - 1] + turn)
  }
  const totalTurning = turning[turning.length - 1]
  const totalLength = along[along.length - 1]
  const measure = points.map((_, i) => {
    const byTurning = totalTurning > 0 ? turning[i] / totalTurning : 0
    const byLength = totalLength > 0 ? along[i] / totalLength : 0
    return totalTurning > 0 ? 0.5 * byTurning + 0.5 * byLength : byLength
  })
  const splits = [0]
  let index = 0
  for (let piece = 1; piece < pieces; piece++) {
    while (index < points.length - 1 && measure[index] < piece / pieces) index++
    splits.push(Math.min(Math.max(index, splits[piece - 1] + MIN_PIECE_POINTS - 1), points.length - 1 - (pieces - piece) * (MIN_PIECE_POINTS - 1)))
  }
  splits.push(points.length - 1)
  return splits
}

type FittedPiece = Piece & { parameters: number[] }

/**
 * Fitted pieces of one run by their first and last point index. A piece
 * depends only on its points and end tangents, which those indices fix, so
 * balancing (which moves one split at a time) and the next curve count reuse
 * every piece whose ends did not move.
 */
type PieceCache = Map<number, FittedPiece>

function fitSplits(points: Pt[], splits: number[], startTangent: Pt, endTangent: Pt, cache: PieceCache) {
  const pieces: FittedPiece[] = []
  const tangents: [Pt, Pt][] = []
  for (let j = 0; j + 1 < splits.length; j++) {
    const from = splits[j]
    const to = splits[j + 1]
    const pieceStart = j === 0 ? startTangent : tangentThrough(points, from)
    const pieceEnd = j + 2 === splits.length ? endTangent : scale(tangentThrough(points, to), -1)
    tangents.push([pieceStart, pieceEnd])
    const key = from * points.length + to
    let piece = cache.get(key)
    if (!piece) {
      piece = fitPiece(points.slice(from, to + 1), pieceStart, pieceEnd)
      cache.set(key, piece)
    }
    pieces.push(piece)
  }
  return { pieces, tangents }
}

/**
 * Fits `count` pieces, moving each split towards the neighbour with the larger
 * error until the errors balance, so no vertex sits where it makes one curve
 * much worse than the next. Then tunes the handles for the smallest worst error.
 */
function balancedFit(points: Pt[], count: number, startTangent: Pt, endTangent: Pt, cache: PieceCache) {
  if (points.length < count * (MIN_PIECE_POINTS - 1) + 1) return null
  const splits = initialSplits(points, count)
  const steps = splits.map(() => Math.max(1, Math.floor(points.length / (count * 4))))
  const directions = splits.map(() => 0)
  let best: { splits: number[]; error: number } | null = null

  for (let iteration = 0; iteration < BALANCE_ITERATIONS; iteration++) {
    const { pieces } = fitSplits(points, splits, startTangent, endTangent, cache)
    const error = Math.max(...pieces.map((piece) => piece.error))
    if (!best || error < best.error) best = { splits: [...splits], error }
    if (count === 1) break

    let moved = false
    for (let j = 1; j < splits.length - 1; j++) {
      const direction = pieces[j - 1].error > pieces[j].error ? -1 : 1
      if (directions[j] !== 0 && direction !== directions[j]) steps[j] = Math.max(1, Math.floor(steps[j] / 2))
      directions[j] = direction
      const lowest = splits[j - 1] + MIN_PIECE_POINTS - 1
      const highest = splits[j + 1] - (MIN_PIECE_POINTS - 1)
      const next = Math.min(highest, Math.max(lowest, splits[j] + direction * steps[j]))
      if (next !== splits[j]) moved = true
      splits[j] = next
    }
    if (!moved) break
  }

  if (!best) return null
  const { pieces, tangents } = fitSplits(points, best.splits, startTangent, endTangent, cache)
  const tuned = pieces.map((piece, j) => {
    const from = best.splits[j]
    const to = best.splits[j + 1]
    return minimaxHandles(points.slice(from, to + 1), tangents[j][0], tangents[j][1], piece)
  })
  return { cubics: tuned.map((piece) => piece.cubic), error: Math.max(...tuned.map((piece) => piece.error)) }
}

/**
 * Schneider's split-at-the-worst-point gives a first count of curves; then
 * counts from half of it up are fitted again with balanced splits and tuned
 * handles, and the first within the tolerance is kept.
 */
function fitRunBalanced(points: Pt[], startTangent: Pt, endTangent: Pt, tolerance: number, out: Cubic[]) {
  const greedy: Cubic[] = []
  fitRun(points, startTangent, endTangent, tolerance, greedy)
  if (points.length > MAX_BALANCED_POINTS || points.length <= 2) {
    out.push(...greedy)
    return
  }

  let chosen: Cubic[] | null = null
  const cache: PieceCache = new Map()
  // The greedy fit can use up to about twice the curves needed; search down to half.
  for (let count = Math.max(1, Math.ceil(greedy.length / 2)); count <= greedy.length + 1; count++) {
    const fit = balancedFit(points, count, startTangent, endTangent, cache)
    if (fit && fit.error <= tolerance) {
      chosen = fit.cubics
      break
    }
  }
  out.push(...(chosen ?? greedy))
}

/**
 * The fit is only checked at the points, so a long edge with no points along
 * it lets the curve bow out unseen. Adding points every few tolerances along
 * every edge closes that gap. A run that is a single edge stays a line.
 */
function densify(run: Pt[], tolerance: number) {
  if (run.length <= 2) return run
  const step = tolerance * DENSIFY_TOLERANCES
  const dense: Pt[] = [run[0]]
  for (let i = 1; i < run.length; i++) {
    const from = run[i - 1]
    const to = run[i]
    const pieces = Math.ceil(length(sub(to, from)) / step)
    for (let piece = 1; piece < pieces; piece++) {
      const t = piece / pieces
      dense.push({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t })
    }
    dense.push(to)
  }
  return dense
}

function withoutDuplicates(points: Pt[], minimumGap: number) {
  const kept: Pt[] = []
  for (const point of points) {
    const previous = kept[kept.length - 1]
    if (previous && length(sub(point, previous)) <= minimumGap) continue
    kept.push(point)
  }
  while (kept.length > 1 && length(sub(kept[0], kept[kept.length - 1])) <= minimumGap) kept.pop()
  return kept
}

function turnAngle(previous: Pt, point: Pt, next: Pt) {
  const incoming = normalize(sub(point, previous))
  const outgoing = normalize(sub(next, point))
  const cosine = Math.min(1, Math.max(-1, dot(incoming, outgoing)))
  return Math.acos(cosine)
}

/** A cubic whose handles lie on its chord, within tolerance, is a line. */
function asSegment(cubic: Cubic, tolerance: number): Seg {
  const [p0, c1, c2, p1] = cubic
  const chord = sub(p1, p0)
  const chordLength = length(chord)
  if (chordLength > 0) {
    const direction = scale(chord, 1 / chordLength)
    const offLine = (point: Pt) => {
      const relative = sub(point, p0)
      return Math.abs(relative.x * direction.y - relative.y * direction.x)
    }
    const along = (point: Pt) => dot(sub(point, p0), direction)
    const handlesInside = along(c1) >= 0 && along(c2) <= chordLength
    if (offLine(c1) <= tolerance * 0.5 && offLine(c2) <= tolerance * 0.5 && handlesInside) return { p0, p1 }
  }
  return { p0, p1, c1, c2 }
}

/** A point between two lines that don't run the same way is a corner, not a smooth break. */
function setSmoothTangent(tangentAt: Map<number, Pt | null>, index: number, direction: Pt) {
  const existing = tangentAt.get(index)
  if (existing === null) return
  if (existing && dot(existing, direction) < Math.cos(CORNER_ANGLE / 4)) {
    tangentAt.set(index, null)
    return
  }
  tangentAt.set(index, direction)
}

/** Closed polygon -> a closed ring of segments that stays within `tolerance` of it. */
export function fitClosedRing(polygon: Pt[], tolerance: number): Seg[] {
  const points = withoutDuplicates(polygon, tolerance * 1e-3)
  const count = points.length
  if (count < 3) return points.map((point, i) => ({ p0: point, p1: points[(i + 1) % count] }))

  // Break points: corners, and both ends of a long straight edge (a line in
  // the outline, such as a stroke's side), so it stays a line. At a smooth
  // break the curve next to the line takes the line's direction as tangent.
  const edge = (i: number) => length(sub(points[(i + 1) % count], points[i]))
  const tangentAt = new Map<number, Pt | null>()
  for (let i = 0; i < count; i++) {
    const angle = turnAngle(points[(i + count - 1) % count], points[i], points[(i + 1) % count])
    if (angle > CORNER_ANGLE) tangentAt.set(i, null)
  }
  for (let i = 0; i < count; i++) {
    const own = edge(i)
    const neighbours = Math.max(edge((i + count - 1) % count), edge((i + 1) % count))
    if (own < tolerance * LONG_EDGE_TOLERANCES || own < neighbours * LONG_EDGE_RATIO) continue
    const direction = normalize(sub(points[(i + 1) % count], points[i]))
    const end = (i + 1) % count
    setSmoothTangent(tangentAt, i, direction)
    setSmoothTangent(tangentAt, end, direction)
  }
  const breaks = [...tangentAt.keys()].sort((a, b) => a - b)

  const cubics: Cubic[] = []
  if (!breaks.length) {
    // A smooth loop: start anywhere, with the tangent through the neighbours.
    const loop = [...points, points[0]]
    const tangent = normalize(sub(points[1], points[count - 1]))
    fitRunBalanced(densify(loop, tolerance), tangent, scale(tangent, -1), tolerance, cubics)
  } else {
    for (let b = 0; b < breaks.length; b++) {
      const from = breaks[b]
      const to = breaks[(b + 1) % breaks.length]
      const run: Pt[] = []
      let index = from
      for (;;) {
        run.push(points[index])
        if (run.length > 1 && index === to) break
        index = (index + 1) % count
      }
      // A run of one edge is an edge of the polygon: a line.
      if (run.length === 2) {
        const third = scale(sub(run[1], run[0]), 1 / 3)
        cubics.push([run[0], add(run[0], third), sub(run[1], third), run[1]])
        continue
      }
      const smoothStart = tangentAt.get(from)
      const smoothEnd = tangentAt.get(to)
      const startTangent = smoothStart ?? normalize(sub(run[1], run[0]))
      const endTangent = smoothEnd ? scale(smoothEnd, -1) : normalize(sub(run[run.length - 2], run[run.length - 1]))
      fitRunBalanced(densify(run, tolerance), startTangent, endTangent, tolerance, cubics)
    }
  }
  return cubics.map((cubic) => asSegment(cubic, tolerance))
}
