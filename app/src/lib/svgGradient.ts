/**
 * Reads <linearGradient> and <radialGradient> elements into Gradient values.
 *
 * Follows href chains the way SVG does: each attribute comes from the first
 * gradient in the chain that sets it, and the stops from the first one that
 * has any. objectBoundingBox units (the default) are resolved against the
 * painted element's own bounding box.
 */
import { parseColor, type Rgba } from './color'
import { flattenSubpaths } from './flatten'
import { multiply, type Matrix, type Subpath } from './geom'
import {
  focalInsideCircle,
  type Gradient,
  type GradientStop,
  type LinearGeometry,
  type RadialGeometry,
  type SpreadMethod,
} from './gradient'
import { parseTransform } from './transform'

export type GradientReader = {
  byId: (id: string) => Element | null
  /** A stop's stop-color or stop-opacity from the CSS cascade, or null to read its attributes. */
  computedStopValue: (stop: Element, property: 'stop-color' | 'stop-opacity') => string | null
  /** Root viewport size, for percentages in userSpaceOnUse. */
  viewport: { width: number; height: number }
}

export type PaintTarget = {
  /** The element's subpaths in its own user space. */
  localSubpaths: Subpath[]
  /** The element's user space to absolute coordinates. */
  transform: Matrix
}

type Bounds = {
  x: number
  y: number
  width: number
  height: number
}

const XLINK = 'http://www.w3.org/1999/xlink'
const MAX_CHAIN = 8

function isGradient(element: Element | null): element is Element {
  if (!element) return false
  return element.localName === 'linearGradient' || element.localName === 'radialGradient'
}

function hrefOf(element: Element) {
  const href = element.getAttribute('href') ?? element.getAttributeNS(XLINK, 'href')
  if (!href || !href.startsWith('#')) return null
  return href.slice(1)
}

function chainOf(id: string, reader: GradientReader): Element[] {
  const chain: Element[] = []
  let current = reader.byId(id)
  while (isGradient(current) && chain.length < MAX_CHAIN && !chain.includes(current)) {
    chain.push(current)
    const next = hrefOf(current)
    if (!next) break
    current = reader.byId(next)
  }
  return chain
}

function attributeOf(chain: Element[], name: string) {
  for (const element of chain) {
    const value = element.getAttribute(name)
    if (value !== null && value.trim() !== '') return value.trim()
  }
  return null
}

function stopValue(stop: Element, property: 'stop-color' | 'stop-opacity', reader: GradientReader) {
  const computed = reader.computedStopValue(stop, property)
  if (computed) return computed
  const inline = (stop as SVGElement).style?.getPropertyValue?.(property)
  if (inline) return inline.trim()
  return stop.getAttribute(property)
}

function parseOffset(value: string | null) {
  if (!value) return 0
  const trimmed = value.trim()
  let offset = parseFloat(trimmed)
  if (trimmed.endsWith('%')) offset /= 100
  if (!Number.isFinite(offset)) return 0
  return Math.max(0, Math.min(1, offset))
}

function parseStopColor(value: string | null): Rgba {
  const trimmed = (value ?? 'black').trim()
  if (trimmed === 'transparent') return { rgb: 0, alpha: 0 }
  return parseColor(trimmed) ?? { rgb: 0, alpha: 1 }
}

function parseStopOpacity(value: string | null) {
  if (!value) return 1
  const trimmed = value.trim()
  let opacity = parseFloat(trimmed)
  if (trimmed.endsWith('%')) opacity /= 100
  if (!Number.isFinite(opacity)) return 1
  return Math.max(0, Math.min(1, opacity))
}

/** The stops of a gradient (through its href chain), with `paintOpacity` multiplied into alpha. */
export function readStops(id: string, reader: GradientReader, paintOpacity: number): GradientStop[] | null {
  const chain = chainOf(id, reader)
  for (const element of chain) {
    const stopElements = Array.from(element.children).filter((child) => child.localName === 'stop')
    if (!stopElements.length) continue

    const stops: GradientStop[] = []
    let previousOffset = 0
    for (const stopElement of stopElements) {
      const offset = Math.max(previousOffset, parseOffset(stopElement.getAttribute('offset')))
      previousOffset = offset
      const color = parseStopColor(stopValue(stopElement, 'stop-color', reader))
      const opacity = parseStopOpacity(stopValue(stopElement, 'stop-opacity', reader))
      stops.push({ offset, color: { rgb: color.rgb, alpha: color.alpha * opacity * paintOpacity } })
    }
    return stops
  }
  return null
}

function localBounds(subpaths: Subpath[]): Bounds | null {
  const polylines = flattenSubpaths(subpaths, 1e-3)
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const polyline of polylines) {
    for (const point of polyline.points) {
      minX = Math.min(minX, point.x)
      minY = Math.min(minY, point.y)
      maxX = Math.max(maxX, point.x)
      maxY = Math.max(maxY, point.y)
    }
  }
  if (!Number.isFinite(minX)) return null
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

type LengthAxis = 'x' | 'y' | 'diagonal'

function lengthReader(chain: Element[], boundingBoxUnits: boolean, viewport: GradientReader['viewport']) {
  const diagonal = Math.sqrt((viewport.width * viewport.width + viewport.height * viewport.height) / 2)
  return (name: string, fallback: string, axis: LengthAxis) => {
    const raw = attributeOf(chain, name) ?? fallback
    const value = parseFloat(raw)
    if (!Number.isFinite(value)) return 0
    if (!raw.endsWith('%')) return value
    const fraction = value / 100
    if (boundingBoxUnits) return fraction
    if (axis === 'x') return fraction * viewport.width
    if (axis === 'y') return fraction * viewport.height
    return fraction * diagonal
  }
}

function spreadOf(chain: Element[]): SpreadMethod {
  const value = attributeOf(chain, 'spreadMethod')
  if (value === 'reflect' || value === 'repeat') return value
  return 'pad'
}

function geometryOf(kind: string, length: ReturnType<typeof lengthReader>, chain: Element[]): LinearGeometry | RadialGeometry {
  if (kind === 'linearGradient') {
    return {
      kind: 'linear',
      start: { x: length('x1', '0%', 'x'), y: length('y1', '0%', 'y') },
      end: { x: length('x2', '100%', 'x'), y: length('y2', '0%', 'y') },
    }
  }
  const center = { x: length('cx', '50%', 'x'), y: length('cy', '50%', 'y') }
  const radius = length('r', '50%', 'diagonal')
  const hasFocalX = attributeOf(chain, 'fx') !== null
  const hasFocalY = attributeOf(chain, 'fy') !== null
  let focalX = center.x
  if (hasFocalX) focalX = length('fx', '50%', 'x')
  let focalY = center.y
  if (hasFocalY) focalY = length('fy', '50%', 'y')
  const focal = focalInsideCircle(center, radius, { x: focalX, y: focalY })
  return { kind: 'radial', center, radius, focal }
}

/**
 * The gradient `id` as painted on `target`, or null when it can't be drawn as
 * one (missing, no stops, or objectBoundingBox units on a shape with no area).
 */
export function readGradient(id: string, reader: GradientReader, target: PaintTarget, paintOpacity: number): Gradient | null {
  const chain = chainOf(id, reader)
  if (!chain.length) return null
  const stops = readStops(id, reader, paintOpacity)
  if (!stops || !stops.length) return null

  const boundingBoxUnits = attributeOf(chain, 'gradientUnits') !== 'userSpaceOnUse'
  let unitsMatrix: Matrix = [1, 0, 0, 1, 0, 0]
  if (boundingBoxUnits) {
    const bounds = localBounds(target.localSubpaths)
    if (!bounds || bounds.width <= 0 || bounds.height <= 0) return null
    unitsMatrix = [bounds.width, 0, 0, bounds.height, bounds.x, bounds.y]
  }

  const length = lengthReader(chain, boundingBoxUnits, reader.viewport)
  const geometry = geometryOf(chain[0].localName, length, chain)
  const gradientTransform = parseTransform(attributeOf(chain, 'gradientTransform'))
  const inUserSpace = multiply(unitsMatrix, gradientTransform)
  const transform = multiply(target.transform, inUserSpace)
  return { geometry, stops, spread: spreadOf(chain), transform }
}
