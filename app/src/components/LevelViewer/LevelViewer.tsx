import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { parseLevel } from '../../lib/levelModel'
import type { StageTransform } from '../../lib/sourceRaster'
import { panBy, zoomAt, type ViewTransform } from '../../lib/viewTransform'
import { useViewerScene, VIEWER_BACKGROUND, type ViewerMode } from './useViewerScene'
import { ViewerToolbar } from './ViewerToolbar'
import './LevelViewer.css'

type LevelViewerProps = {
  xml: string
  svgText: string
  stageTransform: StageTransform
  /** Changes when another file is loaded: the view fits the new drawing. */
  documentKey: string
  onMismatch?: (ratio: number | null) => void
  /** A newer conversion is running; the view still shows this one. */
  converting?: boolean
}

const WHEEL_ZOOM_STEP = 1.0015

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return target.closest('input, textarea, select, [contenteditable="true"]') !== null
}

/**
 * The level as the game draws it, with the source SVG and a pixel diff in the
 * same view. Wheel zooms, drag pans, double click fits.
 * Keys: G game, S source, D diff, H handles, F fit.
 */
export function LevelViewer({ xml, svgText, stageTransform, documentKey, onMismatch, converting = false }: LevelViewerProps) {
  const frame = useRef<HTMLDivElement>(null)
  const gameLayer = useRef<HTMLDivElement>(null)
  const overlayCanvas = useRef<HTMLCanvasElement>(null)
  const refs = useMemo(() => ({ frame, gameLayer, overlayCanvas }), [])

  const [mode, setMode] = useState<ViewerMode>('game')
  const [showHandles, setShowHandles] = useState(false)
  const [userView, setUserView] = useState<ViewTransform | null>(null)
  const [viewOwner, setViewOwner] = useState(documentKey)

  // A new document drops the user's zoom (state reset during render, no effect needed).
  if (viewOwner !== documentKey) {
    setViewOwner(documentKey)
    setUserView(null)
  }

  const model = useMemo(() => parseLevel(xml), [xml])
  const { fitted, mismatch } = useViewerScene(refs, { model, svgText, stageTransform, mode, showHandles, view: userView })
  const view = userView ?? fitted

  useEffect(() => {
    onMismatch?.(mismatch)
  }, [mismatch, onMismatch])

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

  return (
    <div className="level-viewer">
      <ViewerToolbar
        mode={mode}
        onMode={setMode}
        showHandles={showHandles}
        onShowHandles={setShowHandles}
        onFit={() => setUserView(null)}
        mismatch={mismatch}
        zoom={view ? view.scale : null}
      />
      <div
        ref={frame}
        className="frame"
        style={{ background: VIEWER_BACKGROUND }}
        onPointerDown={onPointerDown}
        onDoubleClick={() => setUserView(null)}
      >
        <canvas ref={overlayCanvas} className="layer" hidden={!overlayVisible} aria-label="Source or difference" />
        <div ref={gameLayer} className="layer" />
        {converting && (
          <p className="converting" role="status">
            Converting
          </p>
        )}
      </div>
      {model.problems.length > 0 && (
        <ul className="problems">
          {model.problems.map((problem) => <li key={problem}>{problem}</li>)}
        </ul>
      )}
    </div>
  )
}
