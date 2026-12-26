/**
 * A resolved SVG gradient: its geometry in gradient space, its stops, and the
 * matrix from gradient space to absolute coordinates (the element's transform,
 * objectBoundingBox units and gradientTransform already multiplied in).
 *
 * Colors interpolate between stops without premultiplying alpha, the way
 * browsers paint SVG gradients.
 */
import type { Rgba } from './color'
import type { Matrix, Pt } from './geom'

export type GradientStop = {
  /** 0..1, never below the previous stop's offset. */
  offset: number
  /** Alpha already includes stop-opacity and fill-opacity. */
  color: Rgba
}

export type SpreadMethod = 'pad' | 'reflect' | 'repeat'

export type LinearGeometry = {
  kind: 'linear'
  start: Pt
  end: Pt
}

/** The focal radius (fr) is taken as 0; a focal point outside the circle is moved just inside it. */
export type RadialGeometry = {
  kind: 'radial'
  center: Pt
  radius: number
  focal: Pt
}

export type Gradient = {
  geometry: LinearGeometry | RadialGeometry
  stops: GradientStop[]
  spread: SpreadMethod
  /** Gradient space to absolute coordinates. */
  transform: Matrix
}

/** Straight RGBA channels, each 0..1. */
export type Channels = {
  red: number
  green: number
  blue: number
  alpha: number
}

export function toChannels(color: Rgba): Channels {
  return {
    red: ((color.rgb >> 16) & 255) / 255,
    green: ((color.rgb >> 8) & 255) / 255,
    blue: (color.rgb & 255) / 255,
    alpha: color.alpha,
  }
}

function toByte(value: number) {
  const scaled = Math.round(value * 255)
  return Math.max(0, Math.min(255, scaled))
}

export function fromChannels(channels: Channels): Rgba {
  const red = toByte(channels.red)
  const green = toByte(channels.green)
  const blue = toByte(channels.blue)
  const alpha = Math.max(0, Math.min(1, channels.alpha))
  return { rgb: (red << 16) | (green << 8) | blue, alpha }
}

function mix(from: Channels, to: Channels, amount: number): Channels {
  return {
    red: from.red + (to.red - from.red) * amount,
    green: from.green + (to.green - from.green) * amount,
    blue: from.blue + (to.blue - from.blue) * amount,
    alpha: from.alpha + (to.alpha - from.alpha) * amount,
  }
}

/** Gradient parameter after spreadMethod, in 0..1. */
export function spreadParameter(parameter: number, spread: SpreadMethod) {
  if (spread === 'pad') return Math.max(0, Math.min(1, parameter))
  if (spread === 'repeat') return parameter - Math.floor(parameter)
  const period = parameter - 2 * Math.floor(parameter / 2)
  if (period > 1) return 2 - period
  return period
}

export function colorAtOffset(stops: GradientStop[], offset: number): Channels {
  const first = stops[0]
  const last = stops[stops.length - 1]
  if (offset <= first.offset) return toChannels(first.color)
  if (offset >= last.offset) return toChannels(last.color)

  for (let index = 1; index < stops.length; index++) {
    const after = stops[index]
    if (offset > after.offset) continue
    const before = stops[index - 1]
    const span = after.offset - before.offset
    if (span <= 0) return toChannels(after.color)
    const amount = (offset - before.offset) / span
    return mix(toChannels(before.color), toChannels(after.color), amount)
  }
  return toChannels(last.color)
}

export function colorAtParameter(gradient: Gradient, parameter: number) {
  const offset = spreadParameter(parameter, gradient.spread)
  return colorAtOffset(gradient.stops, offset)
}

/** The plain average of the stops: what the converter draws when gradients are averaged. */
export function averageStopColor(stops: GradientStop[]): Rgba {
  let red = 0
  let green = 0
  let blue = 0
  let alpha = 0
  for (const stop of stops) {
    const channels = toChannels(stop.color)
    red += channels.red
    green += channels.green
    blue += channels.blue
    alpha += channels.alpha
  }
  const count = stops.length
  return fromChannels({ red: red / count, green: green / count, blue: blue / count, alpha: alpha / count })
}

/**
 * Gradient parameter (before spread) at a point in gradient space. Radial:
 * the t whose circle, centered at focal + t * (center - focal) with radius
 * t * radius, passes through the point.
 */
export function parameterInGradientSpace(geometry: LinearGeometry | RadialGeometry, point: Pt) {
  if (geometry.kind === 'linear') {
    const axisX = geometry.end.x - geometry.start.x
    const axisY = geometry.end.y - geometry.start.y
    const axisLengthSquared = axisX * axisX + axisY * axisY
    const offsetX = point.x - geometry.start.x
    const offsetY = point.y - geometry.start.y
    return (offsetX * axisX + offsetY * axisY) / axisLengthSquared
  }

  const fromFocalX = point.x - geometry.focal.x
  const fromFocalY = point.y - geometry.focal.y
  const towardsCenterX = geometry.center.x - geometry.focal.x
  const towardsCenterY = geometry.center.y - geometry.focal.y
  const quadratic = towardsCenterX * towardsCenterX + towardsCenterY * towardsCenterY - geometry.radius * geometry.radius
  const linear = fromFocalX * towardsCenterX + fromFocalY * towardsCenterY
  const constant = fromFocalX * fromFocalX + fromFocalY * fromFocalY
  const discriminant = Math.max(0, linear * linear - quadratic * constant)
  // The focal point is inside the circle, so quadratic < 0 and this root is the positive one.
  return (linear - Math.sqrt(discriminant)) / quadratic
}

/** A gradient that paints one color everywhere (SVG: zero-length vector or zero radius). */
export function isDegenerate(gradient: Gradient) {
  const geometry = gradient.geometry
  if (geometry.kind === 'linear') {
    const length = Math.hypot(geometry.end.x - geometry.start.x, geometry.end.y - geometry.start.y)
    return length < 1e-9
  }
  return geometry.radius < 1e-9
}

export function focalInsideCircle(center: Pt, radius: number, focal: Pt): Pt {
  const offsetX = focal.x - center.x
  const offsetY = focal.y - center.y
  const distance = Math.hypot(offsetX, offsetY)
  const limit = radius * 0.999
  if (distance <= limit) return focal
  const shrink = limit / distance
  return { x: center.x + offsetX * shrink, y: center.y + offsetY * shrink }
}
