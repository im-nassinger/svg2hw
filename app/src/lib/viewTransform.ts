/** Stage (level) coordinates -> CSS pixels in the viewer: screen = stage * scale + offset. */
export type ViewTransform = {
  scale: number
  x: number
  y: number
}

export type Bounds = {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

const FIT_PADDING = 24
const MIN_SCALE = 1e-4
const MAX_SCALE = 1e4

export function fitView(bounds: Bounds, width: number, height: number): ViewTransform {
  const contentWidth = Math.max(bounds.maxX - bounds.minX, 1e-6)
  const contentHeight = Math.max(bounds.maxY - bounds.minY, 1e-6)
  const usableWidth = Math.max(width - 2 * FIT_PADDING, 1)
  const usableHeight = Math.max(height - 2 * FIT_PADDING, 1)
  const scale = Math.min(usableWidth / contentWidth, usableHeight / contentHeight)
  return {
    scale,
    x: (width - contentWidth * scale) / 2 - bounds.minX * scale,
    y: (height - contentHeight * scale) / 2 - bounds.minY * scale,
  }
}

/** Zooms by `factor` keeping the stage point under (screenX, screenY) still. */
export function zoomAt(view: ViewTransform, factor: number, screenX: number, screenY: number): ViewTransform {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, view.scale * factor))
  const applied = scale / view.scale
  return {
    scale,
    x: screenX - (screenX - view.x) * applied,
    y: screenY - (screenY - view.y) * applied,
  }
}

export function panBy(view: ViewTransform, dx: number, dy: number): ViewTransform {
  return { scale: view.scale, x: view.x + dx, y: view.y + dy }
}

export type ScreenRect = {
  left: number
  top: number
  right: number
  bottom: number
}

/** Where stage bounds land in the viewer, cut to the viewer's own width and height. */
export function visibleRect(bounds: Bounds, view: ViewTransform, width: number, height: number): ScreenRect {
  const left = bounds.minX * view.scale + view.x
  const top = bounds.minY * view.scale + view.y
  const right = bounds.maxX * view.scale + view.x
  const bottom = bounds.maxY * view.scale + view.y
  return {
    left: Math.max(0, left),
    top: Math.max(0, top),
    right: Math.min(width, right),
    bottom: Math.min(height, bottom),
  }
}

/**
 * The CSS transform (origin at the top left) that moves a picture drawn for `rendered` to where
 * `current` would draw it, so a slow layer can follow the view until it is drawn again.
 */
export function followTransform(rendered: ViewTransform, current: ViewTransform) {
  const scale = current.scale / rendered.scale
  const offsetX = current.x - rendered.x * scale
  const offsetY = current.y - rendered.y * scale
  return `translate(${offsetX}px, ${offsetY}px) scale(${scale})`
}
