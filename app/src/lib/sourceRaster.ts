/**
 * Draws the source SVG into a canvas with the same view as the game render,
 * so the two can be compared pixel for pixel. The root viewBox is replaced by
 * the visible region (in the SVG's own user units), which the browser then
 * renders at the canvas size. Loading through <img> never runs scripts or
 * fetches anything.
 */
import type { ViewTransform } from './viewTransform'

/** SVG user units -> stage: stage = user * scale + (x, y). Comes from buildLevelXml. */
export type StageTransform = {
  scale: number
  x: number
  y: number
}

export type RasterRequest = {
  svgText: string
  stage: StageTransform
  view: ViewTransform
  /** CSS pixels */
  width: number
  height: number
  pixelRatio: number
  background: string
}

function svgForRegion(svgText: string, request: RasterRequest) {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml')
  const root = doc.documentElement
  if (root.localName !== 'svg' || doc.getElementsByTagName('parsererror').length) return null

  const unitsToScreen = request.view.scale * request.stage.scale
  const left = -(request.view.x + request.view.scale * request.stage.x) / unitsToScreen
  const top = -(request.view.y + request.view.scale * request.stage.y) / unitsToScreen
  const regionWidth = request.width / unitsToScreen
  const regionHeight = request.height / unitsToScreen

  root.setAttribute('viewBox', `${left} ${top} ${regionWidth} ${regionHeight}`)
  root.setAttribute('width', String(Math.round(request.width * request.pixelRatio)))
  root.setAttribute('height', String(Math.round(request.height * request.pixelRatio)))
  root.setAttribute('preserveAspectRatio', 'none')
  root.removeAttribute('x')
  root.removeAttribute('y')
  if (!root.getAttribute('xmlns')) root.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  return new XMLSerializer().serializeToString(doc)
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('The SVG could not be drawn'))
    image.src = url
  })
}

export async function rasterizeSource(request: RasterRequest, target: HTMLCanvasElement) {
  const pixelWidth = Math.max(1, Math.round(request.width * request.pixelRatio))
  const pixelHeight = Math.max(1, Math.round(request.height * request.pixelRatio))
  const context = target.getContext('2d', { willReadFrequently: true })
  if (!context) return

  const text = svgForRegion(request.svgText, request)
  const blob = text ? new Blob([text], { type: 'image/svg+xml' }) : null
  const url = blob ? URL.createObjectURL(blob) : null
  try {
    const image = url ? await loadImage(url) : null
    target.width = pixelWidth
    target.height = pixelHeight
    context.fillStyle = request.background
    context.fillRect(0, 0, pixelWidth, pixelHeight)
    if (image) context.drawImage(image, 0, 0, pixelWidth, pixelHeight)
  } finally {
    if (url) URL.revokeObjectURL(url)
  }
}
