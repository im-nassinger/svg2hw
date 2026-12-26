import { useEffect, useRef, useState, type RefObject } from 'react'
import { GameScene } from '../../lib/GameScene'
import { installGameTriangulation } from '../../lib/gameTriangulation'
import type { LevelModel } from '../../lib/levelModel'
import { diffImages } from '../../lib/pixelDiff'
import { rasterizeSource, type StageTransform } from '../../lib/sourceRaster'
import { fitView, followTransform, type Bounds, type ViewTransform } from '../../lib/viewTransform'

/** compare: the source left of a line, the game render right of it. */
export type ViewerMode = 'compare' | 'game' | 'source' | 'diff'

/** The page's own background, behind both renders, so the drawing sits on the page and they compare. */
export const VIEWER_BACKGROUND = '#0c0a0f'
const BACKGROUND_RGB: [number, number, number] = [0x0c, 0x0a, 0x0f]
const SETTLE_MS = 120

type SceneInput = {
  model: LevelModel
  svgText: string
  stageTransform: StageTransform
  mode: ViewerMode
  showHandles: boolean
  view: ViewTransform | null
}

type SceneRefs = {
  frame: RefObject<HTMLDivElement | null>
  /** The scene's own canvas is mounted in here. */
  gameLayer: RefObject<HTMLDivElement | null>
  overlayCanvas: RefObject<HTMLCanvasElement | null>
}

function showsGameArt(mode: ViewerMode) {
  return mode === 'game' || mode === 'compare'
}

function readGamePixels(scene: GameScene, width: number, height: number) {
  const scratch = document.createElement('canvas')
  scratch.width = width
  scratch.height = height
  const context = scratch.getContext('2d', { willReadFrequently: true })
  if (!context) return null
  context.fillStyle = VIEWER_BACKGROUND
  context.fillRect(0, 0, width, height)
  context.drawImage(scene.canvas, 0, 0, width, height)
  return context.getImageData(0, 0, width, height)
}

/** The overlay is redrawn only after the view settles; until then CSS moves the last drawing along. */
function moveOverlay(overlay: HTMLCanvasElement | null, transform: string) {
  if (overlay) overlay.style.transform = transform
}

/**
 * Owns the Pixi scene and keeps the overlay (source or diff) in step with it.
 * Returns the frame size, a fitted view for the current content, the
 * content's stage bounds, and the mismatch ratio of the last comparison.
 */
export function useViewerScene(refs: SceneRefs, input: SceneInput) {
  const sceneRef = useRef<GameScene | null>(null)
  /** The view the overlay was last drawn for; it follows newer views by CSS until drawn again. */
  const overlayViewRef = useRef<ViewTransform | null>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [mismatch, setMismatch] = useState<number | null>(null)
  const [fitted, setFitted] = useState<ViewTransform | null>(null)
  const [contentBounds, setContentBounds] = useState<Bounds | null>(null)
  // Fills need the game's tessellator (WASM) before anything is drawn.
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    installGameTriangulation().then(() => {
      if (!cancelled) setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const layer = refs.gameLayer.current
    const frame = refs.frame.current
    if (!ready || !layer || !frame) return
    const scene = new GameScene()
    scene.canvas.className = 'layer'
    scene.canvas.setAttribute('aria-label', 'Level as drawn in game')
    layer.appendChild(scene.canvas)
    sceneRef.current = scene
    const observer = new ResizeObserver(() => {
      setSize({ width: frame.clientWidth, height: frame.clientHeight })
    })
    observer.observe(frame)
    return () => {
      observer.disconnect()
      scene.destroy()
      sceneRef.current = null
    }
  }, [ready, refs.frame, refs.gameLayer])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    scene.setLevel(input.model)
    const bounds = scene.contentBounds()
    setContentBounds(bounds)
    if (bounds && size.width > 0) setFitted(fitView(bounds, size.width, size.height))
  }, [input.model, size, ready])

  const view = input.view ?? fitted

  // Live layer: redraw on every change, cheap.
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene || !view || size.width === 0) return
    scene.resize(size.width, size.height)
    scene.setView(view)
    scene.setArtVisible(showsGameArt(input.mode))
    scene.setShowHandles(input.showHandles)
    scene.render()

    const overlayView = overlayViewRef.current
    if (overlayView) moveOverlay(refs.overlayCanvas.current, followTransform(overlayView, view))
  }, [view, size, input.mode, input.showHandles, input.model, ready, refs.overlayCanvas])

  // Comparison layer: source raster and diff, once the view settles.
  useEffect(() => {
    const scene = sceneRef.current
    const overlay = refs.overlayCanvas.current
    if (!scene || !overlay || !view || size.width === 0) return
    let cancelled = false
    const pixelRatio = window.devicePixelRatio || 1

    const timer = window.setTimeout(async () => {
      const sourceCanvas = document.createElement('canvas')
      await rasterizeSource(
        {
          svgText: input.svgText,
          stage: input.stageTransform,
          view,
          width: size.width,
          height: size.height,
          pixelRatio,
          background: VIEWER_BACKGROUND,
        },
        sourceCanvas,
      ).catch(() => undefined)
      if (cancelled) return

      scene.setArtVisible(true)
      scene.setShowHandles(false)
      scene.render()
      const game = readGamePixels(scene, sourceCanvas.width, sourceCanvas.height)
      scene.setArtVisible(showsGameArt(input.mode))
      scene.setShowHandles(input.showHandles)
      scene.render()

      const sourceContext = sourceCanvas.getContext('2d', { willReadFrequently: true })
      if (!game || !sourceContext) return
      const source = sourceContext.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height)
      const diff = diffImages(game, source, BACKGROUND_RGB)
      setMismatch(diff.mismatchRatio)

      overlay.width = sourceCanvas.width
      overlay.height = sourceCanvas.height
      const overlayContext = overlay.getContext('2d')
      if (!overlayContext) return
      if (input.mode === 'diff') overlayContext.putImageData(diff.image, 0, 0)
      else overlayContext.drawImage(sourceCanvas, 0, 0)
      overlayViewRef.current = view
      moveOverlay(overlay, '')
    }, SETTLE_MS)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [view, size, input.mode, input.showHandles, input.model, input.svgText, input.stageTransform, refs.overlayCanvas, ready])

  return { size, fitted, contentBounds, mismatch }
}
