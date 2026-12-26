import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { parseLevel } from '../../lib/levelModel'
import type { StageTransform } from '../../lib/sourceRaster'
import { panBy, visibleRect, zoomAt, type ScreenRect, type ViewTransform } from '../../lib/viewTransform'
import { CompareLine } from './CompareLine'
import { useViewerScene, VIEWER_BACKGROUND, type ViewerMode } from './useViewerScene'
import { ViewCounts } from './ViewCounts'
import { ViewSwitch } from './ViewSwitch'
import { ViewTools } from './ViewTools'
import './LevelViewer.css'

type LevelViewerProps = {
  xml: string
  svgText: string
  stageTransform: StageTransform
  /** Changes when another file is loaded: the view fits the new drawing. */
  documentKey: string
  shapeCount: number
  vertexCount: number
  /** A newer conversion is running; the view still shows this one. */
  converting?: boolean
}

const WHEEL_ZOOM_STEP = 1.0015
const SWITCH_GAP = 20
const SWITCH_HEIGHT = 46

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return target.closest('input, textarea, select, [contenteditable="true"]') !== null
}

/** The switch sits on the drawing's bottom edge, but never lower than the viewer allows. */
function switchPosition(rect: ScreenRect | null, frameWidth: number, frameHeight: number) {
  if (!rect) return { left: frameWidth / 2, top: frameHeight - SWITCH_GAP - SWITCH_HEIGHT }

  const centerX = (rect.left + rect.right) / 2
  const top = rect.bottom - SWITCH_GAP - SWITCH_HEIGHT
  const lowest = frameHeight - SWITCH_GAP - SWITCH_HEIGHT
  return { left: centerX, top: Math.min(top, lowest) }
}

/**
 * The level as the game draws it, next to the source SVG, with a pixel diff.
 * Wheel zooms, drag pans, double click fits.
 * Keys: C compare, G game, S source, D diff, H handles, F fit.
 */
export function LevelViewer(props: LevelViewerProps) {
  const { xml, svgText, stageTransform, documentKey, shapeCount, vertexCount, converting = false } = props
  const frame = useRef<HTMLDivElement>(null)
  const gameLayer = useRef<HTMLDivElement>(null)
  const overlayCanvas = useRef<HTMLCanvasElement>(null)
  const refs = useMemo(() => ({ frame, gameLayer, overlayCanvas }), [])

  const [mode, setMode] = useState<ViewerMode>('compare')
  const [showHandles, setShowHandles] = useState(false)
  const [userView, setUserView] = useState<ViewTransform | null>(null)
  const [viewOwner, setViewOwner] = useState(documentKey)
  /** Where the compare line is, as a share of the drawing's visible width. */
  const [lineShare, setLineShare] = useState(0.5)

  // A new document drops the user's zoom (state reset during render, no effect needed).
  if (viewOwner !== documentKey) {
    setViewOwner(documentKey)
    setUserView(null)
  }

  const model = useMemo(() => parseLevel(xml), [xml])
  const { size, fitted, contentBounds, mismatch } = useViewerScene(refs, { model, svgText, stageTransform, mode, showHandles, view: userView })
  const view = userView ?? fitted

  let drawingRect: ScreenRect | null = null
  if (contentBounds && view) drawingRect = visibleRect(contentBounds, view, size.width, size.height)

  let lineX = size.width / 2
  if (drawingRect) lineX = drawingRect.left + lineShare * (drawingRect.right - drawingRect.left)

  const moveLine = (newLineX: number) => {
    if (!drawingRect) return
    const width = Math.max(drawingRect.right - drawingRect.left, 1)
    const share = (newLineX - drawingRect.left) / width
    setLineShare(Math.min(1, Math.max(0, share)))
  }

  // Wheel needs a non-passive listener to stop the page from scrolling.
  useEffect(() => {
    const element = frame.current
    if (!element || !view) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const rect = element.getBoundingClientRect()
      const factor = Math.pow(WHEEL_ZOOM_STEP, -event.deltaY)
      setUserView(zoomAt(view, factor, event.clientX - rect.left, event.clientY - rect.top))
    }
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [view])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 'c') setMode('compare')
      if (key === 'g') setMode('game')
      if (key === 's') setMode('source')
      if (key === 'd') setMode('diff')
      if (key === 'h') setShowHandles((shown) => !shown)
      if (key === 'f') setUserView(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!view || event.button !== 0) return
    const element = event.currentTarget
    element.setPointerCapture(event.pointerId)
    let last = { x: event.clientX, y: event.clientY }
    let current = view
    const onMove = (moveEvent: PointerEvent) => {
      current = panBy(current, moveEvent.clientX - last.x, moveEvent.clientY - last.y)
      last = { x: moveEvent.clientX, y: moveEvent.clientY }
      setUserView(current)
    }
    const onUp = () => {
      element.removeEventListener('pointermove', onMove)
      element.removeEventListener('pointerup', onUp)
      element.removeEventListener('pointercancel', onUp)
    }
    element.addEventListener('pointermove', onMove)
    element.addEventListener('pointerup', onUp)
    element.addEventListener('pointercancel', onUp)
  }

  const overlayVisible = mode !== 'game'
  const comparing = mode === 'compare' && drawingRect !== null
  // In compare mode the source shows only left of the line.
  const overlayStyle = comparing ? { clipPath: `inset(0 ${size.width - lineX}px 0 0)` } : undefined
  const switchStyle = switchPosition(drawingRect, size.width, size.height)

  return (
    <div className="level-viewer">
      <div
        ref={frame}
        className="frame"
        style={{ background: VIEWER_BACKGROUND }}
        onPointerDown={onPointerDown}
        onDoubleClick={() => setUserView(null)}
      >
        <div ref={gameLayer} className="layer" />
        <div className="layer overlay" hidden={!overlayVisible} style={overlayStyle}>
          <canvas ref={overlayCanvas} className="layer" aria-label="Source or difference" />
        </div>
        {comparing && drawingRect && <CompareLine rect={drawingRect} lineX={lineX} onMove={moveLine} />}
        <ViewCounts shapes={shapeCount} vertices={vertexCount} />
        <ViewTools zoom={view ? view.scale : null} showHandles={showHandles} onShowHandles={setShowHandles} onFit={() => setUserView(null)} />
        <ViewSwitch mode={mode} onMode={setMode} mismatch={mismatch} style={switchStyle} />
        {converting && (
          <p className="converting" role="status">
            Converting
          </p>
        )}
        {model.problems.length > 0 && (
          <ul className="problems">
            {model.problems.map((problem) => <li key={problem}>{problem}</li>)}
          </ul>
        )}
      </div>
    </div>
  )
}
